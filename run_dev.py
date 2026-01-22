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
import venv
from pathlib import Path


def create_venv_if_needed(backend_dir: Path) -> Path:
    """Create virtual environment and install dependencies if needed.
    
    Returns the path to the venv python executable.
    """
    venv_dir = backend_dir / "venv"
    
    # Determine the venv python path based on OS
    if sys.platform == "win32":
        venv_python = venv_dir / "Scripts" / "python.exe"
        venv_pip = venv_dir / "Scripts" / "pip.exe"
    else:
        venv_python = venv_dir / "bin" / "python"
        venv_pip = venv_dir / "bin" / "pip"
    
    requirements_file = backend_dir / "requirements.txt"
    
    # Check if venv exists and has the python executable
    if not venv_python.exists():
        print("Virtual environment not found. Creating one...")
        print(f"  Creating venv at: {venv_dir}")
        
        try:
            # Create the virtual environment
            venv.create(venv_dir, with_pip=True)
            print("  ✓ Virtual environment created")
        except Exception as e:
            print(f"  ✗ Failed to create venv: {e}")
            print("  Trying alternative method with subprocess...")
            try:
                subprocess.run(
                    [sys.executable, "-m", "venv", str(venv_dir)],
                    check=True
                )
                print("  ✓ Virtual environment created")
            except subprocess.CalledProcessError as e:
                print(f"  ✗ Failed to create venv: {e}")
                raise RuntimeError("Could not create virtual environment")
        
        # Install dependencies
        if requirements_file.exists():
            print(f"  Installing dependencies from {requirements_file.name}...")
            try:
                subprocess.run(
                    [str(venv_pip), "install", "-r", str(requirements_file)],
                    check=True,
                    capture_output=True,
                    text=True
                )
                print("  ✓ Dependencies installed")
            except subprocess.CalledProcessError as e:
                print(f"  ✗ Failed to install dependencies: {e}")
                print(f"  stdout: {e.stdout}")
                print(f"  stderr: {e.stderr}")
                raise RuntimeError("Could not install dependencies")
        else:
            print(f"  ⚠ No requirements.txt found at {requirements_file}")
        
        print()
    else:
        # Venv exists, but let's check if dependencies are installed
        # by checking if uvicorn is available
        try:
            result = subprocess.run(
                [str(venv_python), "-c", "import uvicorn"],
                capture_output=True
            )
            if result.returncode != 0:
                print("Dependencies missing. Installing...")
                if requirements_file.exists():
                    subprocess.run(
                        [str(venv_pip), "install", "-r", str(requirements_file)],
                        check=True,
                        capture_output=True
                    )
                    print("  ✓ Dependencies installed")
        except Exception:
            pass  # If check fails, we'll catch the error later when running
    
    return venv_python


def run_backend():
    """Run the FastAPI backend server"""
    print("Starting backend server...")
    backend_dir = Path(__file__).parent / "backend"
    
    # Ensure venv exists and get the python path
    try:
        venv_python = create_venv_if_needed(backend_dir)
    except RuntimeError as e:
        print(f"Error setting up backend: {e}")
        print("Please manually create a venv and install requirements:")
        print(f"  cd {backend_dir}")
        print("  python -m venv venv")
        print("  source venv/bin/activate  # or venv\\Scripts\\activate on Windows")
        print("  pip install -r requirements.txt")
        return

    os.chdir(backend_dir)
    
    # Run using the venv python
    try:
        cmd = [str(venv_python), "main.py"]
        subprocess.run(cmd)
    except Exception as e:
        print(f"Failed to run backend: {e}")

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
