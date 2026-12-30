"""Offline tests for the actual review route and provider adapter."""
from unittest import TestCase
from unittest.mock import patch
from uuid import uuid4

import httpx
from fastapi.testclient import TestClient
import main as app


class Fallback(TestCase):
    def test_provider_failure_is_bounded_and_private(self):
        real = httpx.AsyncClient
        for status, expected in [(400,502), (401,502), (403,502), (429,429), (500,502), (0,502), (200,502)]:
            with self.subTest(status=status):
                calls = []
                def provider(request):
                    calls.append(request.url.host)
                    if status == 0:
                        raise httpx.ReadTimeout("private detail")
                    return httpx.Response(status, text="private detail")
                app.peers.clear()
                app.calls.clear()
                def transport(**kwargs):
                    return real(transport=httpx.MockTransport(provider), **kwargs)
                with patch.multiple(app, KEY="test-only", MODEL="gemini-test", LIMIT=2), patch.object(app,"reserve",return_value=True), patch.object(httpx,"AsyncClient",side_effect=transport), TestClient(app.app) as client:
                    r=client.post("/api/v1/analyze",headers={"Origin":app.ORIGIN},json={
                        "schemaVersion":1,"operationId":str(uuid4()),"consent":True,
                        "source":{"id":"s1","revision":1,"text":"Create a booking form."},
                        "localDraft":{"text":"Booking form"}})
                    self.assertEqual(r.status_code,expected)
                    self.assertEqual(len(calls),1)
                    self.assertNotIn("private detail",r.text)
                    self.assertEqual(set(r.json()),{"code","requestId"})
