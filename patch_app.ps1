$content = Get-Content app.js -Raw -Encoding utf8

# The apostrophe in "You'll" is U+2019 (right single quotation mark)
$apos = [char]0x2019

$old = "      const isApproved = (user.uid === ownerUid) || (profile.exists() && profile.data().approved === true);`n      if (!isApproved) {`n        showStatus(`"Your request is waiting for approval. You$($apos)ll receive a secure password link after approval.`", `"info`");`n        await signOut(auth);`n        return;`n      }"

if (-not $content.Contains($old)) {
    # Debug: show what we have
    $idx = $content.IndexOf("waiting for approval")
    Write-Host "Context around 'waiting for approval':"
    Write-Host $content.Substring([Math]::Max(0,$idx-50), 200)
    Write-Error "OLD BLOCK NOT FOUND"
    exit 1
}

$new = "      let isApproved = (user.uid === ownerUid) || (profile.exists() && profile.data().approved === true);`n      // Auto-approve fj-eligible accounts: verified email local part ending in 'fj' (case-insensitive).`n      // The Firestore rule enforces this same constraint server-side -- the client cannot bypass it.`n      if (!isApproved && user.emailVerified && profile.exists() && !profile.data().approved) {`n        const localPart = (user.email || '').split('@')[0].toLowerCase();`n        if (localPart.endsWith('fj')) {`n          try { await updateDoc(doc(db, 'users', user.uid), { approved: true }); isApproved = true; } catch (_) {}`n        }`n      }`n      if (!isApproved) {`n        showStatus(`"Your request is waiting for approval. You$($apos)ll receive a secure password link after approval.`", `"info`");`n        await signOut(auth);`n        return;`n      }"

$updated = $content.Replace($old, $new)
[System.IO.File]::WriteAllText("$PWD\app.js", $updated, [System.Text.Encoding]::UTF8)
Write-Host "PATCHED OK"
