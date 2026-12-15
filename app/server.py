import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


APP_DIRECTORY = Path(__file__).resolve().parent
MODEL_FILE = APP_DIRECTORY.parent / "model" / "decision_tree.json"
FEED_FILE = APP_DIRECTORY.parent / "data" / "social_posts.json"
PRESETS_FILE = APP_DIRECTORY.parent / "data" / "photo_presets.json"
MODEL_ROUTE = "/model/decision_tree.json"
FEED_ROUTE = "/data/social_posts.json"
PRESETS_ROUTE = "/data/photo_presets.json"


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(APP_DIRECTORY), **kwargs)

    def translate_path(self, path: str) -> str:
        route = urlsplit(path).path
        if route == MODEL_ROUTE:
            return str(MODEL_FILE)
        if route == FEED_ROUTE:
            return str(FEED_FILE)
        if route == PRESETS_ROUTE:
            return str(PRESETS_FILE)
        return super().translate_path(path)

    def list_directory(self, path: str):
        self.send_error(404, "Directory listings are disabled")
        return None


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the VibeGram browser app.")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()

    server = ThreadingHTTPServer((args.host, args.port), AppHandler)
    print(f"VibeGram is available at http://localhost:{args.port}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping VibeGram.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
