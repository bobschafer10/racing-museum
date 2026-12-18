#!/usr/bin/env python3
"""Finalize explicitly staged newspaper issues. No deletes or replacement of existing archive objects."""
import argparse, csv, datetime, hashlib, io, json, os, re, subprocess, tempfile, time
from pathlib import Path
from urllib.parse import quote
from concurrent.futures import ThreadPoolExecutor
import boto3, requests
from botocore.config import Config
from botocore.exceptions import ClientError

def parse_spec(spec):
    issues = {}
    for pair in spec.split(","):
        date, sep, count = pair.strip().partition(":")
        if not sep or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date) or not count.isdigit():
            raise ValueError("Expected YYYY-MM-DD:pagecount, separated by commas")
        datetime.date.fromisoformat(date)
        n = int(count)
        if date in issues or not 1 <= n <= 200: raise ValueError("Duplicate date or invalid page count")
        issues[date] = n
    if not 1 <= len(issues) <= 50 or sum(issues.values()) > 1500:
        raise ValueError("Batch limited to 50 issues and 1500 pages")
    return issues

def main_setup():
    parser = argparse.ArgumentParser()
    parser.add_argument("--publication", choices=["checkered-flag-racing-news","midwest-racing-news"], required=True)
    parser.add_argument("--issues", required=True)
    parser.add_argument("--execute", action="store_true")
    return parser.parse_args()

# The module may be imported by tests without credentials.
if __name__ == "__main__":
    args = main_setup()
    issues = parse_spec(args.issues)
    PUBLICATION = args.publication
    ROOT = "newspapers/" + PUBLICATION
    BUCKET = "umarm-newspapers"
    base = os.environ["SUPABASE_URL"].rstrip("/")
    if base != "https://szvkleurojiwqkkztxtr.supabase.co": raise ValueError("Unexpected Supabase project")
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    headers = {"apikey":key,"Content-Type":"application/json"}
    if not key.startswith("sb_secret_"): headers["Authorization"] = "Bearer " + key
    url = base + "/rest/v1/newspaper_ocr_pages"
    r2 = boto3.client("s3", endpoint_url=os.environ["R2_ENDPOINT"],
        aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"],
        aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"], region_name="auto",
        config=Config(signature_version="s3v4", retries={"max_attempts":5,"mode":"standard"},s3={"addressing_style":"path"}))
    out = Path("newspaper-ingestion-reports")
    out.mkdir(exist_ok=True)
def request(method, params=None, data=None, prefer=None):
    h = dict(headers)
    if prefer: h["Prefer"] = prefer
    for attempt in range(4):
        try:
            response = requests.request(method,url,params=params,json=data,headers=h,timeout=120)
            if response.status_code in (429,500,502,503,504):
                response.raise_for_status()
            elif not response.ok:
                raise ValueError(f"Database {method} HTTP {response.status_code}: {response.text[:400]}")
            else:
                return response.json() if response.content else None
        except (requests.RequestException,) as exc:
            if attempt == 3: raise
            time.sleep(2 ** attempt)

def rows_for(date):
    rows = request("GET",{"select":"storage_path,status,ocr_text,ocr_json","publication_code":"eq."+PUBLICATION,"issue_date":"eq."+date,"limit":"500"})
    return {r["storage_path"]:r for r in rows}

def complete(row):
    return bool(row and row.get("status")=="complete" and (row.get("ocr_text") or "").strip())

def layout_ready(row):
    return bool(complete(row) and ((row.get("ocr_json") or {}).get("line_layout") or {}).get("lines"))

def parse_tsv(raw):
    words = []
    width = height = 0
    for row in csv.DictReader(io.StringIO(raw), delimiter="\t", quoting=csv.QUOTE_NONE):
        try:
            level = int(row["level"])
            x,y,w,h = (int(row[k]) for k in ("left","top","width","height"))
            if level==1:
                width,height = max(width,w),max(height,h)
            if level!=5: continue
            text = (row.get("text") or "").strip()
            if not text: continue
            conf = float(row["conf"])
            words.append((tuple(row[k] for k in ("block_num","par_num","line_num")),text,x,y,w,h,conf))
        except (KeyError,ValueError,TypeError):
            continue
    if not words or not width or not height:
        raise ValueError("No usable OCR line layout")
    grouped = {}
    for word in words: grouped.setdefault(word[0],[]).append(word)
    lines = []
    for group in grouped.values():
        x=min(w[2] for w in group); y=min(w[3] for w in group)
        right=max(w[2]+w[4] for w in group); bottom=max(w[3]+w[5] for w in group)
        scores=[w[6] for w in group if w[6]>=0]
        lines.append({"t":" ".join(w[1] for w in group),"x":x/width,"y":y/height,"w":(right-x)/width,"h":(bottom-y)/height,"s":max(0,min(1,sum(scores)/len(scores)/100)) if scores else 0})
    lines.sort(key=lambda line:(line["y"],line["x"]))
    scores=[w[6] for w in words if w[6]>=0]
    return lines, sum(scores)/len(scores)/100 if scores else None

def process(date,label,prior):
    path=f"{ROOT}/{date}/{label}"
    obj=r2.get_object(Bucket=BUCKET,Key=path)
    try: image=obj["Body"].read()
    finally: obj["Body"].close()
    digest=hashlib.sha256(image).hexdigest()
    expected=obj.get("Metadata",{}).get("sha256")
    if expected and digest!=expected: raise ValueError("Mismatched verified source SHA-256")
    if complete(prior):
        if not layout_ready(prior): raise ValueError("Existing complete OCR lacks layout; manual review required")
        prior_digest=(prior.get("ocr_json") or {}).get("source_sha256")
        if prior_digest and prior_digest!=digest: raise ValueError("Existing OCR source hash differs")
        return "preserved"
    with tempfile.TemporaryDirectory() as tmp:
        src=Path(tmp)/"page.jpg"; src.write_bytes(image)
        dst=Path(tmp)/"page"
        last_error=None
        for psm in ("11","3"):
            try:
                subprocess.run(["tesseract",str(src),str(dst),"-l","eng","--psm",psm,"txt","tsv"],check=True,timeout=240,capture_output=True,env={**os.environ,"OMP_THREAD_LIMIT":"1"})
                ocr=dst.with_suffix(".txt").read_text(encoding="utf-8").strip()
                if not ocr: raise ValueError("Blank OCR")
                lines,avg=parse_tsv(dst.with_suffix(".tsv").read_text(encoding="utf-8"))
                break
            except (subprocess.SubprocessError,ValueError,FileNotFoundError) as exc:
                last_error=exc
        else: raise RuntimeError(f"No usable OCR: {last_error}")
    now=datetime.datetime.now(datetime.timezone.utc).isoformat()
    record={"publication_code":PUBLICATION,"issue_date":date,"page_label":label,"storage_path":path,"mime_type":"image/jpeg","status":"complete","ocr_engine":"Tesseract","ocr_model":f"eng --psm {psm} TSV","ocr_text":ocr,"ocr_json":{"source_sha256":digest,"line_layout":{"lines":lines}},"avg_confidence":avg,"error_message":None,"processed_at":now,"updated_at":now}
    if prior is None:
        request("POST",{"on_conflict":"storage_path"},record,"resolution=ignore-duplicates,return=minimal")
    elif prior.get("status")!="complete":
        request("PATCH",{"storage_path":"eq."+path,"status":"neq.complete"},record,"return=minimal")
    else:
        raise RuntimeError("Existing complete-status blank row; manual review required rather than overwrite")
    return "processed"


def labels_for(count):
    return [f"{i:03d}.jpg" for i in range(1,count+1)]

def get_bytes(path):
    r = requests.get(f"{base}/storage/v1/object/media/{quote(path,safe='/')}",headers=headers,timeout=180)
    r.raise_for_status()
    return r.content, r.headers.get("Content-Type","application/octet-stream")

def list_source(prefix):
    result=[]
    while True:
        r = requests.post(base+"/storage/v1/object/list/media",headers=headers,
            json={"prefix":prefix,"limit":100,"offset":len(result),"sortBy":{"column":"name","order":"asc"}},timeout=90)
        r.raise_for_status()
        page=r.json()
        if not isinstance(page,list) or any(not row.get("id") for row in page): raise ValueError("Unexpected or nested source listing")
        result.extend(row["name"] for row in page)
        if len(page)<100: return result

def ensure_r2(path, data, content_type, execute):
    digest=hashlib.sha256(data).hexdigest()
    def read_hash():
        obj=r2.get_object(Bucket=BUCKET,Key=path)
        try: return hashlib.sha256(obj["Body"].read()).hexdigest()
        finally: obj["Body"].close()
    try: actual=read_hash()
    except ClientError as exc:
        if exc.response.get("ResponseMetadata",{}).get("HTTPStatusCode")!=404: raise
        if not execute: return "would-copy"
        try:
            r2.put_object(Bucket=BUCKET,Key=path,Body=data,ContentType=content_type,Metadata={"sha256":digest},IfNoneMatch="*")
        except ClientError as race:
            if race.response.get("ResponseMetadata",{}).get("HTTPStatusCode") not in (409,412): raise
        actual=read_hash()
        if actual!=digest: raise ValueError("R2 readback mismatch: "+path)
        return "copied"
    if actual!=digest: raise ValueError("Existing R2 object differs; no overwrite: "+path)
    return "verified-existing"

def validate_entry(meta,date,labels):
    root=f"{base}/storage/v1/object/public/media/{ROOT}/{date}/"
    if meta.get("slug")!=date or meta.get("issueDate")!=date or meta.get("publicationSlug")!=PUBLICATION:
        raise ValueError("Metadata issue identity mismatch")
    if meta.get("pages")!=[root+x for x in labels]: raise ValueError("Metadata page URLs differ from expected ordered pages")
    for field,name in [("coverImage","front-cover.jpg"),("backCoverImage","back-cover.jpg"),("thumbnail","thumbnail.jpg")]:
        if meta.get(field)!=root+name: raise ValueError("Metadata asset URL mismatch: "+field)
    return {k:meta[k] for k in ("slug","title","publication","publicationSlug","year","issueDate","description","summary","coverImage","backCoverImage","thumbnail","pages") if k in meta}

def run():
    manifest_path=Path("public/data/newspapers-manifest.json")
    manifest=json.loads(manifest_path.read_text(encoding="utf-8"))
    existing={(e["publicationSlug"], e["slug"]):e for e in manifest}
    report={"publication":PUBLICATION,"execute":args.execute,"issues":[],"status":"started"}
    def save(): (out/"report.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    save()
    entries=[]
    try:
        # Check all inventories and metadata first, before any remote writes.
        for date,count in sorted(issues.items()):
            prefix=f"{ROOT}/{date}"
            labels=labels_for(count)
            expected=set(labels+["front-cover.jpg","back-cover.jpg","thumbnail.jpg","newspaper.json","ocr.txt"])
            actual=set(list_source(prefix))
            if actual!=expected: raise ValueError(f"{date}: unexpected source inventory; missing={sorted(expected-actual)}, extra={sorted(actual-expected)}")
            entry=validate_entry(json.loads(get_bytes(prefix+"/newspaper.json")[0]),date,labels)
            prior=existing.get((PUBLICATION,date))
            if prior and prior.get("pages")!=entry["pages"]: raise ValueError(f"{date}: published issue conflicts; no replacement")
            entries.append(entry)
        for entry in entries:
            date=entry["issueDate"]; labels=labels_for(issues[date]); prefix=f"{ROOT}/{date}"
            item={"date":date,"expected_pages":len(labels),"objects":{},"ocr_complete":0}
            report["issues"].append(item); save()
            for name in labels+["front-cover.jpg","back-cover.jpg","thumbnail.jpg","ocr.txt","newspaper.json"]:
                path=prefix+"/"+name
                data,ct=get_bytes(path)
                if not data and name!="ocr.txt": raise ValueError("Empty asset: "+path)
                item["objects"][name]=ensure_r2(path,data,ct,args.execute)
                save()
            if args.execute:
                previous=rows_for(date)
                with ThreadPoolExecutor(max_workers=2) as pool:
                    futures=[pool.submit(process,date,label,previous.get(prefix+"/"+label)) for label in labels]
                    for f in futures: f.result()
                final=rows_for(date)
                ordered=[final.get(prefix+"/"+label) for label in labels]
                if not all(layout_ready(r) for r in ordered): raise ValueError(f"{date}: incomplete OCR layout")
                item["ocr_complete"]=len(ordered)
                (out/(date+"-ocr.txt")).write_text("\n\n".join(f"--- {l} ---\n{r['ocr_text']}" for l,r in zip(labels,ordered)),encoding="utf-8")
            save()
        if args.execute:
            additions=[e for e in entries if (e["publicationSlug"],e["slug"]) not in existing]
            if additions:
                manifest.extend(additions)
                manifest.sort(key=lambda e:(e["publicationSlug"],e["issueDate"]))
                manifest_path.write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
        report["status"]="success" if args.execute else "dry-run-complete"
    except Exception as e:
        report["status"]="failed"; report["error"]=str(e)[:500]; raise
    finally: save()

if __name__=="__main__": run()
