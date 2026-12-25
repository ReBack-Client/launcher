Unicode true
RequestExecutionLevel user
!include "MUI2.nsh"
!include "nsDialogs.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!include "x64.nsh"
!define APPKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\RebackClient"
Name "Reback Launcher"
Caption "Reback Launcher  @VERSION@"
OutFile "@OUTPUT@"
InstallDir "$LOCALAPPDATA\Programs\Reback"
SetCompressor /SOLID zlib
ShowInstDetails nevershow
ShowUninstDetails nevershow
BrandingText "Reback Launcher  @VERSION@"
VIProductVersion "@VERSION@.0"
VIAddVersionKey "ProductVersion" "@VERSION@"
VIAddVersionKey "ProductName" "Reback Launcher"
VIAddVersionKey "FileDescription" "Reback Launcher Setup"
VIAddVersionKey "FileVersion" "@VERSION@"
VIAddVersionKey "LegalCopyright" "Reback Launcher contributors"
!define MUI_ICON "@ICON@"
!define MUI_UNICON "@ICON@"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Reback Launcher"
!define MUI_WELCOMEPAGE_TEXT "Установка Reback Launcher для Windows x64. Закрой игру и лаунчер. Установщик создаст ярлыки и запись для удаления. Игра загружается отдельно после выбора онлайн-режима и нажатия «Играть». Игровые файлы и данные профиля сохраняются при удалении."
!insertmacro MUI_PAGE_WELCOME
!define MUI_LICENSEPAGE_BUTTON "Далее"
!define MUI_LICENSEPAGE_TEXT_TOP "Конфиденциальность · Privacy policy"
!define MUI_LICENSEPAGE_TEXT_BOTTOM "На следующем шаге можно отключить сетевые функции. / Choose network access on the next page."
!insertmacro MUI_PAGE_LICENSE "@PRIVACY@"
Page custom PrivacyOptions PrivacyChoice
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Reback.exe"
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!define MUI_FINISHPAGE_RUN_TEXT "Запустить Reback Launcher"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Russian"
Var stage
Var installed
Var updating
Var mutex
Var allowNetwork
Var networkBox
Function PrivacyOptions
  nsDialogs::Create 1018
  Pop $0
  @IF@ $0 == error
    Abort
  @END@
  @TEXT@ 0 0 100% 72u "Лаунчер работает с сервисами Reback. При включении сети он загружает новости и восстанавливает вход. Игра распространяется отдельно и имеет закрытый исходный код.$\r$\n$\r$\nReback uses network services for news and account access. The separately downloaded game is proprietary. To stay offline, leave the box unchecked."
  Pop $0
  @CHECK@ 0 82u 100% 22u "Разрешить сетевые функции / Enable online features"
  Pop $networkBox
  @IF@ $allowNetwork == 1
    @MARK@ $networkBox
  @END@
  @TEXT@ 0 112u 100% 36u "Для изменения выбора повтори установку. Сетевой вход и игра требуют разрешения.$\r$\nRerun setup to change this choice. Sign-in and Play require online access."
  Pop $0
  nsDialogs::Show
FunctionEnd
Function PrivacyChoice
  @STATE@ $networkBox $allowNetwork
FunctionEnd
Function .onInit
  StrCpy $allowNetwork 0
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Нужна 64-разрядная версия Windows." /SD IDOK
    Abort
  @END@
  System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Local\RebackClientSetup-v1") p .r0 ?e'
  Pop $1
  StrCpy $mutex $0
  @IF@ $1 == 183
    Abort
  @END@
  @PARAMS@ $0
  ClearErrors
  @OPTIONS@ $0 "/UPDATE" $1
  IfErrors +2
  StrCpy $updating "yes"
FunctionEnd

Section "Reback Client"
  SetShellVarContext current
  SetRegView 64
  StrCpy $installed 0
  ClearErrors
  CreateDirectory "$INSTDIR"
  GetTempFileName $stage "$INSTDIR"
  IfErrors fail
  Delete "$stage"
  CreateDirectory "$stage"
  IfErrors fail
  ClearErrors
  SetOverwrite on
  @EXTRACT@
  IfErrors discard
  SetOutPath "$INSTDIR"
  StrCpy $0 100
  wait_ready:
    ClearErrors
    IfFileExists "$INSTDIR\Reback.exe" 0 ready
    FileOpen $1 "$INSTDIR\Reback.exe" a
    IfErrors wait_more
    FileClose $1
    Goto ready
  wait_more:
    IntOp $0 $0 - 1
    @IF@ $0 > 0
      Sleep 150
      Goto wait_ready
    @END@
    Goto discard
  ready:
  @BACKUP@
  @INSTALL@
  @IF@ $INSTDIR == "$LOCALAPPDATA\Programs\Reback"
    WriteUninstaller "$INSTDIR\Uninstall.exe"
    CreateShortcut "$SMPROGRAMS\Reback Client.lnk" "$INSTDIR\Reback.exe"
    @IF@ $updating != "yes"
      CreateShortcut "$DESKTOP\Reback Client.lnk" "$INSTDIR\Reback.exe"
    @END@
    WriteRegStr HKCU "@KEY@" "DisplayName" "Reback Launcher"
    WriteRegStr HKCU "@KEY@" "DisplayVersion" "@VERSION@"
    WriteRegStr HKCU "@KEY@" "Publisher" "ReBack Client"
    WriteRegStr HKCU "@KEY@" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "@KEY@" "DisplayIcon" "$INSTDIR\Reback.exe"
    WriteRegStr HKCU "@KEY@" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegDWORD HKCU "@KEY@" "NoModify" 1
    WriteRegDWORD HKCU "@KEY@" "NoRepair" 1
  @END@
  Delete "$INSTDIR\online.enabled"
  IfFileExists "$INSTDIR\online.enabled" rollback
  @IF@ $allowNetwork == 1
    ClearErrors
    FileOpen $0 "$INSTDIR\online.enabled" w
    IfErrors rollback
    FileWrite $0 "enabled-v1"
    FileClose $0
  @END@
  @FORGET@
  RMDir "$stage"
  Goto done
  rollback:
    @UNDO@
  discard:
    SetOutPath "$INSTDIR"
    @DISCARD@
    RMDir "$stage"
  fail:
    MessageBox MB_ICONSTOP|MB_OK "Не удалось установить Reback. Закрой игру и лаунчер, проверь свободное место и повтори установку." /SD IDOK
    SetErrorLevel 1
    Abort
  done:
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  SetRegView 64
  ReadRegStr $0 HKCU "@KEY@" "InstallLocation"
  @IF@ $0 != $INSTDIR
    Abort
  @END@
  ClearErrors
  Delete "$INSTDIR\Reback.exe"
  IfErrors locked
  @REMOVE@
  Delete "$INSTDIR\online.enabled"
  Delete "$INSTDIR\.reback-release.json"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$DESKTOP\Reback Client.lnk"
  Delete "$SMPROGRAMS\Reback Client.lnk"
  DeleteRegKey HKCU "@KEY@"
  RMDir "$INSTDIR"
  Goto removed
  locked:
    MessageBox MB_OK|MB_ICONSTOP "Перед удалением закрой Reback Client." /SD IDOK
    Abort
  removed:
SectionEnd
