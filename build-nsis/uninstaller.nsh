# The App registers ricecall:// itself, for the user who runs it, so the uninstaller that electron-builder makes does not know the entry.

!macro customHeader
  !ifdef BUILD_UNINSTALLER
    Function un.removeProtocol
      Push $0
      Push $1
      Push $2

      # Electron writes "<path of the App>" "%1". Another copy, such as the 32-bit one next to the 64-bit one, has another path.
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

!macro customUnInstall
  # An update removes the old version first, and the new one has the same path.
  ${ifNot} ${isUpdated}
    # The uninstaller goes on as an administrator, who can be another user. This runs in the part that the user has started.
    !insertmacro UAC_AsUser_Call Function un.removeProtocol ${UAC_SYNCINSTDIR}
  ${endIf}
!macroend
