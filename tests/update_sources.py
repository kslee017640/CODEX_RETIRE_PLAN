"""Offline regression checks for the scheduled quote update."""
from datetime import datetime
from pathlib import Path
from unittest.mock import patch
from tempfile import TemporaryDirectory
from io import BytesIO
import json
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import update_prices as prices
import update_post as post


class UpdateTests(unittest.TestCase):
    def test_fallback_and_incomplete_session(self):
        raw = b"[['date'],['20261230',0,0,0,101,55],['20261231',0,0,0,99,1],]"
        with patch.object(prices, 'urlopen', side_effect=[OSError('403'), BytesIO(raw)]):
            _, result = prices.closes('458730', datetime(2026, 12, 31, 14))
        self.assertEqual(result, ({'2026-12-30': 101}, {'2026-12-30': 55}))

    def test_stale_or_bad_quotes(self):
        for source in [[('20261229', 100, 20)], [('20261230', 0, 3)], []]:
            with patch.object(prices, 'chart', return_value=source), patch.object(prices, 'sleep'):
                with self.assertRaises(ValueError):
                    prices.closes('458730', datetime(2027, 1, 1), previous='2026-12-30')

    def test_post_timeout(self):
        with patch.object(post, 'urlopen', side_effect=[TimeoutError(), BytesIO(b'[]')]), patch.object(post, 'sleep'):
            self.assertEqual(post.request('example', {}), [])

    def test_partial_failure_and_total_outage(self):
        def fetch(code, *args, **kwargs):
            if code != '133690':
                raise ValueError(code)
            return code, ({'2027-01-04': 123456}, {'2027-01-04': 100})

        with TemporaryDirectory() as tmp:
            page, archive = Path(tmp)/'index.html', Path(tmp)/'archive.json'
            page.write_text(prices.PAGE.read_text())
            archive.write_text(prices.ARCHIVE.read_text())
            before = json.loads(archive.read_text())
            with patch.object(prices, 'PAGE', page), patch.object(prices, 'ARCHIVE', archive), patch('builtins.print'):
                with patch.object(prices, 'closes', side_effect=fetch):
                    prices.main()
                after = json.loads(archive.read_text())
                self.assertEqual(after['series']['458730'], before['series']['458730'])
                self.assertEqual(after['latestVolumes']['458730'], before['latestVolumes']['458730'])
                self.assertEqual(after['series']['133690']['2027-01-04'], 123456)
                unchanged = page.read_bytes(), archive.read_bytes()
                with patch.object(prices, 'closes', side_effect=ValueError('403')):
                    with self.assertRaises(RuntimeError):
                        prices.main()
                self.assertEqual(unchanged, (page.read_bytes(), archive.read_bytes()))


if __name__ == '__main__':
    unittest.main()
