param([Parameter(Mandatory)][string]$File)
$ErrorActionPreference = 'Stop'
$signature = Get-AuthenticodeSignature -LiteralPath $File
if ($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate) {
    throw 'Invalid signature or missing timestamp'
}
$info = (Get-Item -LiteralPath $File).VersionInfo
if ($info.ProductName -cne 'Reback Launcher' -or $info.ProductVersion -ne "$env:RELEASE_VERSION") {
    throw 'Unexpected product metadata'
}
$pin = $signature.SignerCertificate.GetCertHashString([System.Security.Cryptography.HashAlgorithmName]::SHA256)
if ($pin -ne $env:SIGNPATH_CERT_SHA256) { throw 'Unexpected signer' }
Write-Host 'Authenticode, signer, project metadata and timestamp verified'
