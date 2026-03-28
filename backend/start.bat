@echo off
echo Installing dependencies...
pip install -r requirements.txt
echo.
echo Starting Lumiere backend server...
echo API docs available at: http://localhost:8000/docs
echo Admin panel available at: http://localhost:8000/admin/index.html
echo.
uvicorn main:app --reload --host 0.0.0.0 --port 8000
