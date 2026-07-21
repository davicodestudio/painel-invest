@echo off
set GIT_EXE=C:\Users\admin\.gemini\antigravity\scratch\mingit\cmd\git.exe
%GIT_EXE% config user.email "ai@clawhub.com"
%GIT_EXE% config user.name "ClawHub Agent"
%GIT_EXE% remote set-url origin https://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@github.com/davicodestudio/painel-invest.git
%GIT_EXE% add .
%GIT_EXE% commit -m "feat: Integracao completa Supabase (Auth, RLS, DB)"
%GIT_EXE% push origin main
