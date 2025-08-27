@echo off
echo =====================================
echo     WEBSITE DOC TRUYEN TRUYENVUI
echo =====================================
echo.

echo Dang khoi dong MongoDB...
net start MongoDB

echo.
echo Dang khoi dong website...
echo Backend: http://localhost:5000
echo Frontend: http://localhost:3000
echo.

npm run dev

pause










