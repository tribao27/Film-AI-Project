import json
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from pydantic import ValidationError

from app.config import Settings
from app.storyboard import StoryRequest, story_router


def make_request(**changes):
    return StoryRequest(**{
        "model": "openai/gpt-oss-20b", "story": "Chuyến tàu cuối cùng.",
        "style": "Điện ảnh", "ratio": "16:9", "seconds": 15,
        **changes,
    })


def scenes(prefix):
    return [
        {"title": f"{prefix} {i}", "text": "Hạ nhìn ra cửa sổ.", "camera": "Cận cảnh"}
        for i in range(3)
    ]


def endpoints(key):
    settings = Settings(_env_file=None, groq_api_key=key)
    return {route.name: route.endpoint for route in story_router(settings).routes}


@patch("app.storyboard.http.client.HTTPSConnection")
class StoryboardTests(unittest.TestCase):
    def test_missing_key_does_not_contact_provider(self, connection):
        handlers = endpoints("")
        self.assertEqual(handlers["models"](), {"groq": False})
        with self.assertRaises(HTTPException) as error:
            handlers["storyboard"](make_request())
        self.assertEqual(error.exception.status_code, 503)
        connection.assert_not_called()

    def test_only_focused_shot_changes(self, connection):
        response = connection.return_value.getresponse.return_value
        response.status = 200
        board = {"title": "Hạ", "shots": scenes("Mới"), "reply": "Thử đổi góc máy."}
        response.read.return_value = json.dumps({
            "choices": [{"message": {"content": json.dumps(board)}}],
        }).encode()
        handlers = endpoints("mock-key")
        self.assertEqual(handlers["models"](), {"groq": True})
        original = make_request(current=scenes("Gốc"), focus=1, instruction="Gần hơn",
                                history=[{"who": "user", "text": "Giữ nhân vật Hạ"}])
        output = handlers["storyboard"](original)
        self.assertEqual([x.title for x in output.shots], ["Gốc 0", "Mới 1", "Gốc 2"])
        self.assertEqual(original.current[1].title, "Gốc 1")
        sent = json.loads(connection.return_value.request.call_args.args[2])
        content = json.loads(sent["messages"][1]["content"])
        self.assertEqual(content["history"][0]["text"], "Giữ nhân vật Hạ")
        self.assertNotIn("mock-key", json.dumps(sent))
        connection.return_value.close.assert_called_once()

    def test_error_mapping_and_invalid_responses(self, connection):
        response = connection.return_value.getresponse.return_value
        response.read.return_value = b'{"choices":[{"message":{"content":"{}"}}]}'
        for status, expected in [(401, 502), (429, 429), (500, 502), (200, 502)]:
            with self.subTest(status=status):
                response.status = status
                with self.assertRaises(HTTPException) as error:
                    endpoints("mock-key")["storyboard"](make_request())
                self.assertEqual(error.exception.status_code, expected)
                self.assertNotIn("mock-key", error.exception.detail)

    def test_reject_out_of_range_or_unknown_inputs(self, connection):
        for fields in ({"story": " "}, {"story": "x" * 4001}, {"focus": 3},
                       {"model": "unknown"}, {"current": scenes("x")[:2]},
                       {"image": "test"}, {"history": [{"who": "user", "text": "a"}] * 5}):
            with self.assertRaises(ValidationError):
                make_request(**fields)
        connection.assert_not_called()
