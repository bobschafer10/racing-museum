#!/usr/bin/env python3
"""Scoped 1992 CFRN OCR backfill. Read verified R2 scans, write existing OCR table only."""
import concurrent.futures
import csv
import datetime
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
import boto3
import requests
from botocore.config import Config

PUBLICATION = "checkered-flag-racing-news"
ROOT = "newspapers/" + PUBLICATION
BUCKET = "umarm-newspapers"
GROUPS = [
    {"1992-03-04":20,"1992-05-13":32,"1992-05-20":32,"1992-05-27":32,"1992-06-03":36},
    {"1992-06-10":36,"1992-07-08":36,"1992-07-22":36,"1992-07-29":36,"1992-08-05":32},
    {"1992-08-12":32,"1992-09-16":28,"1992-09-23":28,"1992-10-21":24,"1992-11-18":20},
]
assert sum(sum(g.values()) for g in GROUPS)==460
index = int(os.environ["OCR_GROUP"])
assert 0 <= index < len(GROUPS)
issues = GROUPS[index]
base = os.environ["SUPABASE_URL"].rstrip("/")
assert base == "https://szvkleurojiwqkkztxtr.supabase.co", "Unexpected database project"
key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
headers = {"apikey":key,"Content-Type":"application/json"}
if not key.startswith("sb_secret_"):
    headers["Authorization"] = "Bearer " + key
url = base + "/rest/v1/newspaper_ocr_pages"
r2 = boto3.client("s3", endpoint_url=os.environ["R2_ENDPOINT"],
    aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"],
    aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"],
    region_name="auto", config=Config(signature_version="s3v4", retries={"max_attempts":5,"mode":"standard"},s3={"addressing_style":"path"}))
out = Path("ocr-reports")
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
    if complete(prior): return "preserved"
    obj=r2.get_object(Bucket=BUCKET,Key=path)
    try: image=obj["Body"].read()
    finally: obj["Body"].close()
    digest=hashlib.sha256(image).hexdigest()
    expected=obj.get("Metadata",{}).get("sha256")
    if not expected or digest!=expected: raise ValueError("Missing or mismatched verified source SHA-256")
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

report={"group":index,"expected_pages":sum(issues.values()),"issues":[]}
for date,count in issues.items():
    labels=[f"{n:03d}.jpg" for n in range(1,count+1)]
    previous=rows_for(date)
    errors=[]
    stats={"processed":0,"preserved":0}
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        futures={pool.submit(process,date,label,previous.get(f"{ROOT}/{date}/{label}")):label for label in labels}
        for future in concurrent.futures.as_completed(futures):
            label=futures[future]
            try:
                result=future.result(); stats[result]+=1
                print(f"{date} {label}: {result}",flush=True)
            except Exception as exc:
                errors.append({"page":label,"error":str(exc)[:500]})
                print(f"{date} {label}: FAILED {str(exc)[:500]}",flush=True)
    final=rows_for(date)
    ordered=[final.get(f"{ROOT}/{date}/{label}") for label in labels]
    missing=[label for label,row in zip(labels,ordered) if not complete(row)]
    layouts=sum(layout_ready(row) for row in ordered)
    if not missing:
        text="\n\n".join(f"--- {label} ---\n{row['ocr_text'].strip()}" for label,row in zip(labels,ordered))+"\n"
        (out/f"{date}-ocr.txt").write_text(text,encoding="utf-8")
    entry={"date":date,"expected":count,"complete":count-len(missing),"layout_ready":layouts,"missing":missing,"errors":errors,**stats}
    report["issues"].append(entry)
    (out/f"cfrn-1992-group-{index}.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(json.dumps(entry),flush=True)
if any(i["missing"] or i["errors"] for i in report["issues"]):
    raise SystemExit("Some OCR pages require retry/review; completed pages preserved")
print(f"Verified {report['expected_pages']} complete OCR pages in group {index}.",flush=True)
