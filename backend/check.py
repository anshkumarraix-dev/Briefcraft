"""Run the API regression suite with the same interpreter as the service."""
from pathlib import Path
import subprocess
import sys

if __name__ == "__main__":
    subprocess.run([sys.executable, "-m", "pip", "check"], check=True)
    subprocess.run([sys.executable, "-m", "unittest", "discover", "-v"],
                   cwd=Path(__file__).resolve().parent, check=True)
