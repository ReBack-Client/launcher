use std::{env,fs,path::PathBuf,process::Command};

fn main() {
    println!("cargo:rerun-if-env-changed=LAUNCHER_VERSION");
    println!("cargo:rerun-if-changed=../../package.json");
    if env::var("TARGET").unwrap() != "x86_64-pc-windows-msvc" {return}
    let version = env::var("LAUNCHER_VERSION").expect("Use npm run helper from the launcher root");
    let parts: Vec<u16> = version.split('.').map(|s|s.parse().expect("Invalid launcher version")).collect();
    assert_eq!(parts.len(),3);
    let output=PathBuf::from(env::var_os("OUT_DIR").unwrap());
    let kits=PathBuf::from(env::var_os("ProgramFiles(x86)").expect("Windows SDK required")).join("Windows Kits/10/bin");
    let compiler=fs::read_dir(kits).expect("Windows SDK required").flatten()
        .map(|dir|dir.path().join("x64/rc.exe")).filter(|exe|exe.is_file()).max().expect("Install the Windows SDK");
    let resource=output.join("identity.res");
    let source=output.join("identity.rc");
    let numeric=version.replace('.',",");
    fs::write(&source,format!(r#"
1 VERSIONINFO
FILEVERSION {numeric},0
PRODUCTVERSION {numeric},0
FILEOS 0x40004
FILETYPE 1
BEGIN
 BLOCK "StringFileInfo"
 BEGIN
  BLOCK "040904B0"
  BEGIN
   VALUE "ProductName", "Reback Launcher\0"
   VALUE "FileDescription", "Reback Launcher Microsoft sign-in\0"
   VALUE "OriginalFilename", "reback-identity.exe\0"
   VALUE "FileVersion", "{version}\0"
   VALUE "ProductVersion", "{version}\0"
   VALUE "LegalCopyright", "Reback Launcher contributors\0"
  END
 END
 BLOCK "VarFileInfo"
 BEGIN
   VALUE "Translation", 0x409, 1200
 END
END
"#)).unwrap();
    let result=Command::new(compiler).arg("/nologo").arg("/fo").arg(&resource).arg(&source).status().unwrap();
    assert!(result.success(),"Windows resources failed");
    println!("cargo:rustc-link-arg-bins={}",resource.display());
}
