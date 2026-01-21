#!/usr/bin/env python3
"""
Development server script for SymPy Equation GUI
Runs both backend FastAPI server and serves frontend files
"""

import subprocess
import sys
import os
import threading
import time
from pathlib import Path

def run_backend():
    """Run the FastAPI backend server"""
    print("Starting backend server...")
    backend_dir = Path(__file__).parent / "backend"
    venv_python = backend_dir / "venv" / "bin" / "python"
    site_packages = backend_dir / "venv" / "lib" / "python3.11" / "site-packages"

    os.chdir(backend_dir)
    
    # Try using the venv python if it exists, otherwise use system python with PYTHONPATH
    if venv_python.exists():
        try:
            cmd = [str(venv_python), "main.py"]
            subprocess.run(cmd)
        except Exception as e:
            print(f"Failed to use venv python: {e}")
            print("Falling back to system python...")
            env = os.environ.copy()
            env['PYTHONPATH'] = str(site_packages)
            cmd = [sys.executable, "main.py"]
            subprocess.run(cmd, env=env)
    else:
        # Use system python with PYTHONPATH pointing to venv site-packages
        env = os.environ.copy()
        env['PYTHONPATH'] = str(site_packages)
        cmd = [sys.executable, "main.py"]
        subprocess.run(cmd, env=env)

def run_frontend():
    """Serve frontend files using Python's built-in server"""
    print("Starting frontend server...")
    frontend_dir = Path(__file__).parent / "frontend"
    os.chdir(frontend_dir)

    # Use Python's built-in HTTP server
    cmd = [sys.executable, "-m", "http.server", "3000"]
    subprocess.run(cmd)

def main():
    """Main function to run both servers"""
    print("SymPy Equation GUI Development Server")
    print("=====================================")
    print("Backend will be available at: http://localhost:8000")
    print("Frontend will be available at: http://localhost:3000")
    print("Press Ctrl+C to stop both servers")
    print()

    # Start backend in a separate thread
    backend_thread = threading.Thread(target=run_backend, daemon=True)
    backend_thread.start()

    # Give backend a moment to start
    time.sleep(2)

    # Start frontend server (this will block)
    try:
        run_frontend()
    except KeyboardInterrupt:
        print("\nShutting down servers...")
        sys.exit(0)

if __name__ == "__main__":
    main()
