import asyncio

from lambda_handler import handler


def test_lambda_function_url_health_event() -> None:
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        event = {
            "version": "2.0",
            "routeKey": "$default",
            "rawPath": "/api/health",
            "rawQueryString": "",
            "headers": {"host": "lambda.example.com"},
            "requestContext": {
                "accountId": "123456789012",
                "apiId": "fnurl",
                "domainName": "lambda.example.com",
                "http": {
                    "method": "GET",
                    "path": "/api/health",
                    "protocol": "HTTP/1.1",
                    "sourceIp": "127.0.0.1",
                    "userAgent": "pytest",
                },
                "requestId": "req-1",
                "routeKey": "$default",
                "stage": "$default",
                "time": "27/Nov/2026:03:10:00 +0000",
                "timeEpoch": 1795749000000,
            },
            "isBase64Encoded": False,
        }
        resp = handler(event, {})
        assert resp["statusCode"] == 200
        assert '"status":"ok"' in resp["body"]
    finally:
        loop.close()
        asyncio.set_event_loop(None)
