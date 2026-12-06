param(
    [string]$BaseUrl = 'http://localhost:8787',
    [string]$Origin
)

$ErrorActionPreference = 'Stop'
$BaseUrl = $BaseUrl.TrimEnd('/')

function Get-DevVar([string]$Name) {
    $varsPath = Join-Path (Get-Location) '.dev.vars'
    if (-not (Test-Path -LiteralPath $varsPath)) {
        throw 'No se encontró .dev.vars. Ejecuta el script desde la raíz del proyecto.'
    }

    $line = Get-Content -LiteralPath $varsPath | Where-Object { $_ -like "$Name=*" } | Select-Object -First 1
    if (-not $line) { throw "Falta $Name en .dev.vars." }
    return $line.Substring($Name.Length + 1).Trim()
}

$email = Read-Host 'Correo del administrador'
$currentPassword = Read-Host 'Contraseña actual' -AsSecureString
$newPassword = Read-Host 'Nueva contraseña (mínimo 8 caracteres)' -AsSecureString
$confirmPassword = Read-Host 'Repite la nueva contraseña' -AsSecureString

$currentPlain = [System.Net.NetworkCredential]::new('', $currentPassword).Password
$newPlain = [System.Net.NetworkCredential]::new('', $newPassword).Password
$confirmPlain = [System.Net.NetworkCredential]::new('', $confirmPassword).Password

try {
    if ($newPlain.Length -lt 8 -or $newPlain.Length -gt 128) {
        throw 'La nueva contraseña debe tener entre 8 y 128 caracteres.'
    }
    if ($newPlain -cne $confirmPlain) { throw 'Las nuevas contraseñas no coinciden.' }

    if (-not $Origin) { $Origin = Get-DevVar 'ADMIN_ORIGIN' }
    $adminOrigin = $Origin
    $headers = @{ Origin = $adminOrigin }
    $signInBody = @{
        email = $email
        password = $currentPlain
    } | ConvertTo-Json -Compress

    $null = Invoke-RestMethod -Method Post `
        -Uri "$BaseUrl/api/auth/sign-in/email" `
        -Headers $headers `
        -ContentType 'application/json' `
        -Body $signInBody `
        -SessionVariable authSession

    $changeBody = @{
        currentPassword = $currentPlain
        newPassword = $newPlain
        revokeOtherSessions = $true
    } | ConvertTo-Json -Compress

    $null = Invoke-RestMethod -Method Post `
        -Uri "$BaseUrl/api/auth/change-password" `
        -Headers $headers `
        -ContentType 'application/json' `
        -Body $changeBody `
        -WebSession $authSession

    Write-Host 'Contraseña del administrador cambiada. Las demás sesiones fueron revocadas.'
}
finally {
    Remove-Variable email, currentPassword, newPassword, confirmPassword, currentPlain, newPlain, confirmPlain, signInBody, changeBody, authSession -ErrorAction SilentlyContinue
}
