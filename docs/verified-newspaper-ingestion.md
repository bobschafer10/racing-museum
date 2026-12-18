# Verified newspaper ingestion (CFRN and MRN)
 
Use this for **new** consecutively numbered newspaper editions. The previous uploader remains available for legacy operations, but do not use its overwrite-enabled mode for new batches.

## 1. Stage issue folders on the Windows computer

In `C:\Users\schaf\racing-museum`, pull the latest main branch after committing/stashing any existing local edits. In `museum-newspaper-manager\newspaper-upload-batch`, extract ZIPs into separate issue folders, e.g.:

```
newspaper-upload-batch/
  CFRN 1.11.1995/
    1.jpg
    2.jpg
    ...
    20.jpg
  checkered-flag-racing-news_1995-02-08/
    1.jpg
    ...
    24.jpg
```

From `museum-newspaper-manager`, run the following in Command Prompt:

```cmd
npm install
node newspaper-manager.js --stage --dry-run
node newspaper-manager.js --stage
```

Stage accepts only consecutive JPG pages, validates dates, rejects duplicate issue folders, stops rather than silently truncating a batch, and refuses existing manifest/storage issues. It does not update the public manifest. If there is a partial staging failure, preserve existing files and ask for reconciliation; do not use the legacy overwrite mode. The local manager prints successfully staged dates and expected page counts, e.g. `1995-01-11:20,1995-02-08:24`. Copy only the successful specification.

## 2. Finalize on GitHub

Open Actions → **Finalize staged newspaper batch** → Run workflow on main. Select publication, paste the successful date:page-count specification, and leave execute unchecked for a read-only preflight. Check the result and download the report. If successful, run the same specification with execute checked.

The workflow uses existing migration secrets, checks exactly numbered pages and five auxiliary files per issue, validates archive metadata against expected pages, refuses differing R2 copies, uses conditional create-only writes, and reads back the destination bytes for SHA-256 verification. It then OCRs all pages (Tesseract text and normalized line layout), saves them in the existing searchable OCR table, confirms every expected page, and adds verified issue metadata to the website manifest. It never deletes Supabase originals or changes the old migration schedule. Existing complete OCR is preserved; conflicts and incomplete layouts require review. The report includes full OCR text per issue and counts. The older staging OCR text file may contain only first-page text; complete searchable text is in the database and job artifact.

If a run fails, rerun the same exact specification after resolving the reported error. Existing identical R2 bytes and completed OCR are preserved. No archive manifest commit is attempted until every selected issue has verified assets and complete OCR. An interrupted run can leave some OCR records visible via the existing live OCR-backed archive bridge; it does not delete or overwrite original scans.

Limits: 50 issues / 1,500 scans, 200 scans per issue, 330-minute hosted run; start with one edition and then use smaller batches based on observed timing. Keep Supabase available as the existing viewer fallback until public R2 delivery is verified.

## 3. Website verification

After the manifest commit deploys, inspect the archive year, cover, first/middle/last page, and OCR search/clip navigation. The site uses its configured R2 rollout setting, and otherwise continues serving the verified Supabase originals. No global rollout changes are performed by this process. If the host does not auto-deploy a GitHub Actions commit, deploy the latest main commit using the normal hosting procedure.

The first live pilot still requires the prepared local files and a successful preflight.
