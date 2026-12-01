@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo 漫画スタジオのキャラ帳から、酒ラベル帳の看板キャラを作ります（漫画スタジオのファイルは読むだけです）
echo.
python manga_chars.py --out "%USERPROFILE%\Desktop\sake-characters.json"
echo.
echo デスクトップの sake-characters.html で絵を確認してから、sake-characters.json をスマホに送ってください。
pause
