-- SPDX-License-Identifier: GPL-3.0-or-later
-- « Installer ChromaX » : a few dialogs around chromax_setup.py. The package is unpacked in a temporary folder.
property appTitle : "ChromaX"

on run
	set payload to quoted form of (POSIX path of (path to me) & "Contents/Resources/ChromaX.tar.gz")
	set work to do shell script "/usr/bin/mktemp -d /tmp/chromax-installer.XXXXXX"
	try
		do shell script "/usr/bin/tar -xzf - -C " & quoted form of work & " < " & payload
		set setup to quoted form of (work & "/ChromaX/python/bin/ChromaX") & " -B " & quoted form of (work & "/ChromaX/chromax_setup.py")
		set wanted to do shell script "/bin/cat " & quoted form of (work & "/ChromaX/source/Companion/version.json") & " | /usr/bin/sed 's/[^0-9.]//g'"
		mainMenu(setup, wanted, do shell script setup & " status")
	on error message number code
		do shell script "/bin/rm -rf " & quoted form of work
		if code is not -128 then display dialog message with title appTitle buttons {"Fermer"} default button 1 with icon stop
		return
	end try
	do shell script "/bin/rm -rf " & quoted form of work
end run

on mainMenu(setup, wanted, present)
	set intro to "Installe ChromaX " & wanted & " pour l’Ornata Chroma d’origine (RZ03-0204, AZERTY)." & return & return & "• Razer Synapse et Chroma doivent déjà être installés." & return & "• Enregistrez votre scène Chroma : Synapse et Chroma vont être fermés." & return & "• Aucun mot de passe n’est demandé."
	if present is "absent" then
		display dialog intro with title appTitle buttons {"Annuler", "Installer"} default button "Installer" cancel button "Annuler" with icon note
		set choice to "Installer"
	else
		if present is "inconnu" then set present to "autre version"
		set choice to button returned of (display dialog intro & return & return & "Déjà installé : " & present & "." with title appTitle buttons {"Annuler", "Retirer ChromaX", "Installer"} default button "Installer" cancel button "Annuler" with icon note)
	end if
	set progress total steps to -1
	if choice is "Installer" then
		set progress description to "Installation de ChromaX " & wanted & "…"
		perform(setup & " install --yes")
		set answer to button returned of (display dialog "ChromaX " & wanted & " est installé." & return & return & "Ouvrez toujours Synapse en premier. L’onglet ChromaX apparaît en moins d’une minute en général ; ouvrez ensuite Chroma." & return & return & "Pour les voyants d’état du clavier, macOS demandera d’autoriser « ChromaX LED »." with title appTitle buttons {"Terminer", "Ouvrir Synapse"} default button "Ouvrir Synapse" with icon note)
		if answer is "Ouvrir Synapse" then do shell script "/usr/bin/open '/Applications/Razer/Razer Synapse.app' || /usr/bin/open -a 'Razer Synapse'"
	else
		display dialog "Retirer ChromaX ? Synapse et Chroma vont être fermés. Vos profils Razer restent en place." with title appTitle buttons {"Annuler", "Retirer"} default button "Annuler" cancel button "Annuler" with icon caution
		set progress description to "Retrait de ChromaX…"
		perform(setup & " uninstall --yes")
		display dialog "ChromaX est retiré. Vous pouvez rouvrir Synapse." with title appTitle buttons {"Fermer"} default button 1 with icon note
	end if
end mainMenu

on perform(command)
	with timeout of 900 seconds
		do shell script command
	end timeout
end perform
