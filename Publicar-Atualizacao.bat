@echo off
rem Publica uma versao nova do MultiIdle. Este arquivo testa, sobe a versao e envia pro GitHub; quem gera o
rem instalador e publica o Release e o proprio GitHub (.github\workflows\publicar.yml), sem token neste PC.
rem Quem tem o app instalado recebe sozinho.
rem
rem (Se o GitHub Actions estiver fora do ar, "npm run release" ainda publica daqui, com a variavel GH_TOKEN.)
setlocal
cd /d "%~dp0"
set ELECTRON_RUN_AS_NODE=

echo.
echo Que tipo de versao e esta?
echo   1 = correcao pequena   (1.0.0 -^> 1.0.1)
echo   2 = funcao nova        (1.0.0 -^> 1.1.0)
echo   3 = mudanca grande     (1.0.0 -^> 2.0.0)
set /p TIPO=Escolha 1, 2 ou 3:
set NIVEL=patch
if "%TIPO%"=="2" set NIVEL=minor
if "%TIPO%"=="3" set NIVEL=major

echo.
echo == Conferindo as novidades da versao no CHANGELOG.md ==
call node build\notas.js --proxima %NIVEL%
if errorlevel 1 (
  echo.
  echo Abrindo o CHANGELOG.md: escreva o titulo e as novidades da versao nova, salve, feche e rode este arquivo de novo.
  notepad CHANGELOG.md
  pause & exit /b 1
)
git add CHANGELOG.md
git commit -q -m "Novidades da proxima versao" 2>nul

echo.
echo == Rodando os auto-testes ==
call npm run testes || (echo [ERRO] Teste falhou, nada foi publicado. & pause & exit /b 1)
echo == Rodando o teste do app (abre o MultiIdle de teste por ~1 minuto) ==
call npm run teste-app || (echo [ERRO] Teste do app falhou, nada foi publicado. & pause & exit /b 1)

echo == Subindo a versao (%NIVEL%) ==
call npm version %NIVEL% -m "v%%s" || (echo [ERRO] Nao consegui subir a versao. Tem alteracao sem commit? & pause & exit /b 1)

echo == Enviando o codigo e a versao pro GitHub ==
git push --follow-tags || (echo [ERRO] git push falhou. & pause & exit /b 1)

echo.
echo Pronto! O GitHub esta testando e publicando a versao nova (uns 10 minutos).
echo Acompanhe em: https://github.com/GiovanniSguizzardi/MultiIdle/actions
pause
