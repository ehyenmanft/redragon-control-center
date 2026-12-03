# Redragon Control Center

Aplicación de escritorio instalable y distribuible para Windows diseñada para configurar periféricos **Redragon** (mouse, teclado, iluminación RGB, macros y perfiles automáticos) mediante comunicación nativa **Win32 HID** (`SetupAPI` / `hid.dll`), desarrollada con **Tauri v2 (Rust)** + **React 19 + TypeScript + Tailwind CSS**.

## Descarga e Instalación (Windows 10/11 — Sin comandos)

- **[Descargar instalador setup.exe (v1.0.0, Windows x64)](https://github.com/ehyenmanft/redragon-control-center/releases/download/v1.0.0/Redragon.Control.Center_1.0.0_x64-setup.exe)** *(Recomendado)*
- **[Descargar instalador .msi (v1.0.0, Windows x64)](https://github.com/ehyenmanft/redragon-control-center/releases/download/v1.0.0/Redragon.Control.Center_1.0.0_x64_en-US.msi)**
- Ver **[todos los Releases](https://github.com/ehyenmanft/redragon-control-center/releases/latest)**

### Cómo instalar
1. Descarga **`Redragon.Control.Center_1.0.0_x64-setup.exe`** desde el enlace superior.
2. Haz doble clic para ejecutar el asistente de instalación (si Windows SmartScreen muestra un aviso por no tener firma comercial, haz clic en **Más información → Ejecutar de todas formas**).
3. Abre **Redragon Control Center** desde el Menú Inicio; no requiere instalar Node.js, Rust ni ejecutar comandos.

## Características principales

- **Detección USB HID nativa:** Identificación automática de periféricos Redragon y controladores OEM compatibles sin necesidad de servicios externos.
- **Configuración completa de Mouse (familia Holtek `04D9:FCxx`):**
  - Hasta **5 perfiles** almacenados en memoria interna del dispositivo.
  - **5 etapas de DPI** configurables (`100–7200` / `12400 DPI` según modelo).
  - **Polling Rate** (`125 / 250 / 500 / 1000 Hz`) y velocidad de scroll.
  - Remapeo de botones (funciones de mouse, DPI, cambio de perfil/LED, multimedia, atajos, combinaciones de teclado, Rapid Fire y macros en los **15 slots onboard**).
  - 11 modos de iluminación RGB, brillo (`1–3`) y velocidad (`1–8`).
- **Configuración de Teclado (Sinowealth `258A:002A` y catálogo Redragon/Sonix):**
  - Lectura y escritura segura (*Read-Modify-Write*) de iluminación (`RID 0x0A`, **19 modos de iluminación** `0..18`, colores predefinidos/personalizados, brillo, velocidad y dirección) y mapa de teclas (`RID 0x09`).
  - **Respaldo automático de fábrica** antes de escribir en el teclado y restauración con 1 clic.
  - Bloqueo de comandos ISP (`0x05`) para evitar daños en el firmware.
- **Widget Flotante (HUD):** Ventana transparente siempre visible sobre juegos y aplicaciones para ver el perfil activo y ajustar parámetros al instante.
- **Modo Juego (Windows Low-Level Hook):** Bloqueo en tiempo real de tecla Windows (`LWin`/`RWin`), `Alt+Tab` y `Alt+F4`.
- **RGB Sync Studio:** Sincronización de color, brillo, velocidad y efectos en todos los periféricos conectados.
- **Editor y Grabador de Macros:** Captura de pulsaciones con tiempos reales, grabación en memoria onboard del mouse y ejecución por software (`SendInput`).
- **Perfiles Automáticos por Aplicación:** Cambio automático de perfil y Modo Juego según el `.exe` en primer plano.
- **Bandeja del Sistema, Inicio con Windows e Inspector HID:** Minimizado a bandeja, arranque automático (`HKCU\...\Run`), diagnóstico de Feature Reports HID y exportación/importación JSON.
- **Interfaz y Setup bilingües:** Español e Inglés (`ES / EN`).

## Hardware soportado

- **Mouse Holtek:** `04D9:FC38` (M607 Griffin RGB), `04D9:FC30` (M711 Cobra / FPS), `04D9:FC4D` (M908 Impact), `04D9:FC4F` (M719 Invader), `04D9:FC39` (M715 Dagger), `04D9:FC2A` (M709 Tiger), `04D9:FC5C` (M721-Pro), `04D9:FC41` (M990 Legend), `04D9:FC61` (M612 Predator), `04D9:FC2F` (M702 Phoenix), `04D9:FC42` (M909 / M802), `04D9:FC5E` / `04D9:FC02` (M901 Perdition).
- **Teclados Sinowealth / Redragon / Sonix:** `258A:002A` (Gaming KB), `258A:0016`, `258A:0049`, `258A:0090`, `258A:010C`, `0C45:5004`, `0C45:5104`, `0C45:652F`.
- **Mouse Inalámbricos Compx:** `25A7:FA07` / `FA08` (M913 Impact Elite), `25A7:FA34` (M686 Vampire).

## Requisitos de desarrollo (Windows)

- **Node.js** (v20+) y `npm.cmd`
- **Rust** (`rustup` / `cargo` `x86_64-pc-windows-msvc`)
- **Visual Studio Build Tools** (MSVC + Windows SDK)
- **WebView2 Runtime** (incluido en Windows 10/11)

> Nota en PowerShell: si la política de ejecución bloquea `npm.ps1`, utiliza `npm.cmd`.

## Comandos

```powershell
# Instalar dependencias frontend
npm.cmd install

# Ejecutar en modo desarrollo (Tauri + Vite)
npm.cmd run tauri dev

# Ejecutar pruebas unitarias y de lectura HID en Rust
cd src-tauri
cargo test

# Compilar frontend de producción
npm.cmd run build

# Generar ejecutable release e instaladores (.exe NSIS y .msi)
npm.cmd run tauri build
```

Los instaladores se generan en:
- `src-tauri/target/release/bundle/nsis/Redragon Control Center_1.0.0_x64-setup.exe`
- `src-tauri/target/release/bundle/msi/Redragon Control Center_1.0.0_x64_en-US.msi`
