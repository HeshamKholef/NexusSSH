!macro customUnInstall
  MessageBox MB_YESNO|MB_ICONQUESTION "Do you want to completely remove all NexusSSH saved profiles, SSH keys, settings, and database files?" IDNO skipAppPurge
    RMDir /r "$APPDATA\NexusSSH"
    RMDir /r "$APPDATA\hkmedia-ssh"
    RMDir /r "$LOCALAPPDATA\NexusSSH"
    RMDir /r "$LOCALAPPDATA\hkmedia-ssh"
    RMDir /r "$LOCALAPPDATA\hkmedia-ssh-updater"
  skipAppPurge:
!macroend
