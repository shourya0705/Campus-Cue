"""Run python tests/ports.py with any Python 3.12 installation."""
import socket
from pathlib import Path
import sys
import threading
import unittest
import urllib.request

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server import bind_local

class PortTests(unittest.TestCase):
    def test_busy_port(self):
        with socket.socket() as other:
            other.bind(('127.0.0.1', 0))
            other.listen()
            busy = other.getsockname()[1]
            with bind_local(busy) as app:
                self.assertNotEqual(app.server_port, busy)
                self.assertEqual(app.server_address[0], '127.0.0.1')
                thread = threading.Thread(target=app.serve_forever, daemon=True)
                thread.start()
                try:
                    url = f'http://127.0.0.1:{app.server_port}/'
                    with urllib.request.urlopen(url,timeout=5) as page:
                        self.assertIn(b'CampusCue',page.read())
                    with urllib.request.urlopen(url+'api/status',timeout=5) as status:
                        self.assertIn(b'whisper',status.read())
                    with socket.create_connection(('127.0.0.1',busy),timeout=3):
                        other.settimeout(3)
                        conn,_=other.accept()
                        conn.close()
                finally:
                    app.shutdown()
                    thread.join()
    def test_auto(self):
        with bind_local(0) as app:
            self.assertGreater(app.server_port,0)
if __name__=='__main__':
    unittest.main()
