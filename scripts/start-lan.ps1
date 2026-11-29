param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('api', 'web')]
  [string]$Service,

  [string]$LanIp
)

$ErrorActionPreference = 'Stop'
$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$rootEnvFile = Join-Path $repositoryRoot '.env'
$assignedAddresses = @(
  Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty IPAddress
)

if ([string]::IsNullOrWhiteSpace($LanIp)) {
  $LanIp = $env:LAN_HOST_IP
}
if ([string]::IsNullOrWhiteSpace($LanIp) -and (Test-Path $rootEnvFile)) {
  $lanLine = Get-Content $rootEnvFile |
    Where-Object { $_ -match '^\s*LAN_HOST_IP\s*=' } |
    Select-Object -First 1
  if ($lanLine -match '^\s*LAN_HOST_IP\s*=\s*(.*?)\s*$') {
    $LanIp = $Matches[1].Trim()
    if (
      ($LanIp.StartsWith('"') -and $LanIp.EndsWith('"')) -or
      ($LanIp.StartsWith("'") -and $LanIp.EndsWith("'"))
    ) {
      $LanIp = $LanIp.Substring(1, $LanIp.Length - 2)
    }
  }
}

if ([string]::IsNullOrWhiteSpace($LanIp)) {
  $matchingAddresses = @(
    $assignedAddresses |
      Where-Object {
        $_ -match '^192\.168\.1\.(?:[1-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-4])$'
      }
  )
  if ($matchingAddresses.Count -eq 1) {
    $LanIp = $matchingAddresses[0]
  } elseif ($matchingAddresses.Count -gt 1) {
    Write-Error "More than one 192.168.1.X address is assigned. Pass the application-host address explicitly with -LanIp."
    exit 1
  } else {
    $currentAddresses = @(
      $assignedAddresses |
        Where-Object { $_ -notlike '127.*' -and $_ -notlike '169.254.*' }
    )
    $seen = if ($currentAddresses.Count -gt 0) {
      $currentAddresses -join ', '
    } else {
      '(none found)'
    }
    Write-Error "No 192.168.1.X address is assigned to this machine. Current IPv4 addresses: $seen. Assign/connect to the required LAN first, then rerun this command."
    exit 1
  }
}

if (
  $LanIp -notmatch '^192\.168\.1\.(?:[1-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-4])$'
) {
  Write-Error 'LAN_HOST_IP must be a real 192.168.1.1-192.168.1.254 address; placeholders and other subnets are rejected.'
  exit 1
}

if ($assignedAddresses -notcontains $LanIp) {
  Write-Error "LAN_HOST_IP $LanIp is not assigned to this machine. Assign it to this host before starting LAN mode."
  exit 1
}

. (Join-Path $PSScriptRoot 'connection-tests\load-env.ps1')

$databasePort = 5432
$dockerDatabaseUrl = $null
if ($Service -eq 'api') {
  $requiredVariables = @(
    'POSTGRES_DB',
    'POSTGRES_USER',
    'POSTGRES_PASSWORD'
  )
  $missingVariables = @(
    $requiredVariables | Where-Object {
      [string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($_, 'Process'))
    }
  )
  if ($missingVariables.Count -gt 0) {
    Write-Error "Missing required local Docker settings in the root .env: $($missingVariables -join ', ')."
    exit 1
  }

  if ($env:POSTGRES_PORT) {
    if ($env:POSTGRES_PORT -notmatch '^\d+$' -or [int]$env:POSTGRES_PORT -lt 1 -or [int]$env:POSTGRES_PORT -gt 65535) {
      Write-Error 'POSTGRES_PORT must be a valid TCP port.'
      exit 1
    }
    $databasePort = [int]$env:POSTGRES_PORT
  }

  $encodedUser = [Uri]::EscapeDataString($env:POSTGRES_USER)
  $encodedPassword = [Uri]::EscapeDataString($env:POSTGRES_PASSWORD)
  $encodedDatabase = [Uri]::EscapeDataString($env:POSTGRES_DB)
  $dockerDatabaseUrl = "postgresql://${encodedUser}:${encodedPassword}@127.0.0.1:${databasePort}/${encodedDatabase}?schema=public"

  if (
    -not (
      Test-NetConnection -ComputerName '127.0.0.1' -Port $databasePort `
        -InformationLevel Quiet -WarningAction SilentlyContinue
    )
  ) {
    Write-Error "PostgreSQL is not reachable on port $databasePort. Start Docker Desktop, then from the repository root run 'docker compose start postgres redis' to start the existing containers without recreating them. Confirm they are healthy with 'docker compose ps', then retry."
    exit 1
  }
}

$apiPort = 3001
if ($env:API_PORT) {
  if ($env:API_PORT -notmatch '^\d+$' -or [int]$env:API_PORT -lt 1 -or [int]$env:API_PORT -gt 65535) {
    Write-Error 'API_PORT must be a valid TCP port.'
    exit 1
  }
  $apiPort = [int]$env:API_PORT
}

$frontendOrigin = "http://${LanIp}:3000"
$allowedOrigins = @(
  $env:CORS_ORIGINS -split ',' |
    ForEach-Object { $_.Trim() } |
    Where-Object { $_ }
)
if ($allowedOrigins -notcontains $frontendOrigin) {
  $allowedOrigins += $frontendOrigin
}

$overriddenVariables = @(
  'API_HOST',
  'API_PORT',
  'API_BASE_URL',
  'CORS_ORIGINS',
  'DATABASE_URL',
  'DATABASE_URL_UNPOOLED'
)
$previousValues = @{}
foreach ($name in $overriddenVariables) {
  $previousValues[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}

$env:API_PORT = "$apiPort"
$env:CORS_ORIGINS = $allowedOrigins -join ','
if ($Service -eq 'api') {
  $env:DATABASE_URL = $dockerDatabaseUrl
  $env:DATABASE_URL_UNPOOLED = $dockerDatabaseUrl
}

$exitCode = 0
Push-Location $repositoryRoot
try {
  Write-Host "Frontend URL for another device: http://${LanIp}:3000/login"
  Write-Host "Backend URL for another device: http://${LanIp}:$apiPort/health"
  if ($Service -eq 'api') {
    $env:API_HOST = '0.0.0.0'
    Write-Host "Starting API on all interfaces at port $apiPort using the existing local Docker PostgreSQL service."
    Push-Location (Join-Path $repositoryRoot 'api')
    try {
      npm run start:dev
      $exitCode = $LASTEXITCODE
    } finally {
      Pop-Location
    }
  } else {
    $env:API_BASE_URL = "http://${LanIp}:$apiPort"
    Write-Host "Starting Frontend on all interfaces at port 3000; its server-side API URL is $($env:API_BASE_URL)."
    Push-Location (Join-Path $repositoryRoot 'web')
    try {
      npm run dev:lan -- --port 3000
      $exitCode = $LASTEXITCODE
    } finally {
      Pop-Location
    }
  }
} finally {
  Pop-Location
  foreach ($name in $overriddenVariables) {
    $value = $previousValues[$name]
    if ($null -eq $value) {
      Remove-Item "Env:$name" -ErrorAction SilentlyContinue
    } else {
      Set-Item "Env:$name" $value
    }
  }
}

exit $exitCode
