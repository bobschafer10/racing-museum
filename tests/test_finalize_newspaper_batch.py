import importlib.util
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch
import hashlib
from botocore.exceptions import ClientError

spec=importlib.util.spec_from_file_location("ingest", Path(__file__).resolve().parents[1]/"scripts/finalize_newspaper_batch.py")
ingest=importlib.util.module_from_spec(spec)
spec.loader.exec_module(ingest)

class Tests(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(ingest.parse_spec("1995-01-11:20,1995-02-08:24"),{"1995-01-11":20,"1995-02-08":24})
        self.assertEqual(ingest.labels_for(3),["001.jpg","002.jpg","003.jpg"])
    def test_invalid(self):
        for s in ("1995-02-30:20","1995-01-11:0","1995-01-11:201","1995-01-11:20,1995-01-11:20","1995-01-11;20",""):
            with self.subTest(s=s), self.assertRaises(ValueError): ingest.parse_spec(s)
    def test_existing_conflict(self):
        r2=MagicMock()
        r2.get_object.return_value={"Body":MagicMock(read=lambda:b"other")}
        with patch.object(ingest,"r2",r2,create=True),patch.object(ingest,"BUCKET","test",create=True):
            with self.assertRaises(ValueError): ingest.ensure_r2("key",b"source","image/jpeg",True)
            r2.put_object.assert_not_called()
    def test_missing_preflight(self):
        r2=MagicMock()
        r2.get_object.side_effect=ClientError({"ResponseMetadata":{"HTTPStatusCode":404}},"GetObject")
        with patch.object(ingest,"r2",r2,create=True),patch.object(ingest,"BUCKET","test",create=True):
            self.assertEqual(ingest.ensure_r2("key",b"source","image/jpeg",False),"would-copy")
            r2.put_object.assert_not_called()
    def test_verified_copy(self):
        r2=MagicMock()
        r2.get_object.side_effect=[ClientError({"ResponseMetadata":{"HTTPStatusCode":404}},"GetObject"),{"Body":MagicMock(read=lambda:b"source")}]
        with patch.object(ingest,"r2",r2,create=True),patch.object(ingest,"BUCKET","test",create=True):
            self.assertEqual(ingest.ensure_r2("key",b"source","image/jpeg",True),"copied")
            self.assertEqual(r2.put_object.call_args.kwargs["IfNoneMatch"],"*")
            self.assertEqual(r2.put_object.call_args.kwargs["Metadata"]["sha256"],hashlib.sha256(b"source").hexdigest())
if __name__=="__main__": unittest.main()
