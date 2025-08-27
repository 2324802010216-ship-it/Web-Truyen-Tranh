#!/bin/bash

echo "====================================="
echo "    WEBSITE ĐỌC TRUYỆN TRUYENVUI"
echo "====================================="
echo

echo "Đang khởi động MongoDB..."
# Thử khởi động MongoDB bằng nhiều cách khác nhau
if command -v brew &> /dev/null; then
    brew services start mongodb/brew/mongodb-community
elif command -v systemctl &> /dev/null; then
    sudo systemctl start mongod
elif command -v service &> /dev/null; then
    sudo service mongod start
else
    echo "Vui lòng khởi động MongoDB thủ công"
fi

echo
echo "Đang khởi động website..."
echo "Backend: http://localhost:5000"
echo "Frontend: http://localhost:3000"
echo

npm run dev










