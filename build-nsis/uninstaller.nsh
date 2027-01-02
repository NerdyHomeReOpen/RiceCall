# What the uninstaller that electron-builder makes leaves behind, or takes along although it is still needed.

!macro customHeader
  !ifdef BUILD_UNINSTALLER
    Var hadDesktopShortcut
    Var hadStartMenuShortcut

    # Runs in the part of the uninstaller that the user has started. The other part goes on as an administrator, who can be another user.
    Function un.cleanUpAsUser
      Push $0
      Push $1
      Push $2

      # Windows removes no folder in which a program stands.
      SetOutPath "$TEMP"

      # The App registers ricecall:// itself, for the user who runs it. Electron writes "<path of the App>" "%1". Another copy, such as the 32-bit one next to the 64-bit one, has another path.
      ReadRegStr $0 HKCU "Software\Classes\ricecall\shell\open\command" ""
      StrCpy $1 '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
      StrLen $2 $1
      StrCpy $0 $0 $2

      ${if} $0 == $1
        DeleteRegKey HKCU "Software\Classes\ricecall"
      ${endIf}

      Pop $2
      Pop $1
      Pop $0
    FunctionEnd
  !endif
!macroend

# The shortcuts are gone when customUnInstall runs, and nobody wants one back that they have deleted themselves.
!macro customUnInit
  StrCpy $hadDesktopShortcut "false"
  StrCpy $hadStartMenuShortcut "false"

  ${if} ${FileExists} "$DESKTOP\${SHORTCUT_NAME}.lnk"
    StrCpy $hadDesktopShortcut "true"
  ${endIf}

  ${if} ${FileExists} "$SMPROGRAMS\${SHORTCUT_NAME}.lnk"
    StrCpy $hadStartMenuShortcut "true"
  ${endIf}
!macroend

!macro customUnInstall
  # An update removes the old version first, and the new one has the same path.
  ${ifNot} ${isUpdated}
    !insertmacro UAC_AsUser_Call Function un.cleanUpAsUser ${UAC_SYNCINSTDIR}
    SetOutPath "$TEMP"
    RMDir "$INSTDIR"

    # The 32-bit and the 64-bit version share their shortcuts. The entry of this one is gone by now, so one that is found belongs to the other.
    SetRegView 64
    ReadRegStr $0 HKLM "${INSTALL_REGISTRY_KEY}" InstallLocation

    ${if} $0 == ""
      SetRegView 32
      ReadRegStr $0 HKLM "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${endIf}

    ${if} ${FileExists} "$0\${APP_EXECUTABLE_FILENAME}"
      # A shortcut starts the App in the folder that is set here.
      SetOutPath "$0"

      ${if} $hadDesktopShortcut == "true"
        CreateShortCut "$DESKTOP\${SHORTCUT_NAME}.lnk" "$0\${APP_EXECUTABLE_FILENAME}" "" "$0\${APP_EXECUTABLE_FILENAME}" 0 "" "" "${APP_DESCRIPTION}"
        WinShell::SetLnkAUMI "$DESKTOP\${SHORTCUT_NAME}.lnk" "${APP_ID}"
      ${endIf}

      ${if} $hadStartMenuShortcut == "true"
        CreateShortCut "$SMPROGRAMS\${SHORTCUT_NAME}.lnk" "$0\${APP_EXECUTABLE_FILENAME}" "" "$0\${APP_EXECUTABLE_FILENAME}" 0 "" "" "${APP_DESCRIPTION}"
        WinShell::SetLnkAUMI "$SMPROGRAMS\${SHORTCUT_NAME}.lnk" "${APP_ID}"
      ${endIf}
    ${endIf}
  ${endIf}
!macroend
