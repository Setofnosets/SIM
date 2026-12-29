use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

const MAX_PACK_BYTES: u64 = 128 * 1024 * 1024;
const MAX_FOLDER_MOD_BYTES: u64 = 64 * 1024 * 1024;
const MAX_SAVE_BYTES: u64 = 16 * 1024 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredSaveRow {
    pub slot_id: String,
    pub kind: String,
    pub envelope: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredPackMetaRecord {
    pub id: String,
    pub name: String,
    pub version: String,
    pub author: String,
    pub description: String,
    pub license: String,
    pub sha256: String,
    pub pack_type: String,
    pub enabled: bool,
    pub load_order: i64,
    #[serde(default)]
    pub content_warnings: Vec<String>,
    #[serde(default)]
    pub overrides: Vec<String>,
    pub installed_at_iso: String,
    #[serde(default)]
    pub acknowledged_warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredPackPayload {
    pub id: String,
    pub name: String,
    pub version: String,
    pub author: String,
    pub description: String,
    pub license: String,
    pub sha256: String,
    pub pack_type: String,
    pub enabled: bool,
    pub load_order: i64,
    #[serde(default)]
    pub content_warnings: Vec<String>,
    #[serde(default)]
    pub overrides: Vec<String>,
    pub installed_at_iso: String,
    #[serde(default)]
    pub acknowledged_warnings: Vec<String>,
    pub zip_base64: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PackMetaPatch {
    pub enabled: Option<bool>,
    pub load_order: Option<i64>,
    pub acknowledged_warnings: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderModFilePayload {
    pub path: String,
    pub data_base64: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UnpackedFolderModPayload {
    pub folder_name: String,
    pub files: Vec<FolderModFilePayload>,
    pub registry_meta: BTreeMap<String, StoredPackMetaRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedFilePayload {
    pub filename: String,
    pub kind: String,
    pub data_base64: String,
}

pub fn saves_dir(base_dir: &Path) -> PathBuf {
    base_dir.join("saves")
}

pub fn mods_dir(base_dir: &Path) -> PathBuf {
    base_dir.join("mods")
}

pub fn chronicle_path(base_dir: &Path) -> PathBuf {
    base_dir.join("chronicle.json")
}

pub fn registry_path(base_dir: &Path) -> PathBuf {
    mods_dir(base_dir).join("registry.json")
}

pub fn ensure_dirs(base_dir: &Path) -> Result<(), String> {
    fs::create_dir_all(saves_dir(base_dir))
        .map_err(|e| format!("Failed to create saves directory: {e}"))?;
    fs::create_dir_all(mods_dir(base_dir))
        .map_err(|e| format!("Failed to create mods directory: {e}"))?;
    Ok(())
}

/// Strictly validates storage IDs (save slot IDs, pack IDs) to prevent path traversal.
pub fn sanitize_id(id: &str) -> Result<String, String> {
    if id.is_empty() {
        return Err("Identifier must not be empty.".to_string());
    }
    if id.starts_with('.') || id.contains("..") || id.contains('/') || id.contains('\\') {
        return Err(format!("Invalid identifier '{id}'."));
    }
    if !id
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '_' || c == '-')
    {
        return Err(format!(
            "Identifier '{id}' contains disallowed characters."
        ));
    }
    Ok(id.to_string())
}

/// Sanitizes a single filename for export outputs (strips any directory components).
pub fn sanitize_filename(name: &str) -> Result<String, String> {
    let candidate = Path::new(name)
        .file_name()
        .and_then(|s| s.to_str())
        .ok_or_else(|| format!("Invalid filename '{name}'."))?;
    if candidate.is_empty() || candidate == "." || candidate == ".." {
        return Err(format!("Invalid filename '{name}'."));
    }
    let cleaned: String = candidate
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-' | ' ') {
                c
            } else {
                '_'
            }
        })
        .collect();
    if cleaned.starts_with('.') {
        return Err(format!("Invalid hidden filename '{name}'."));
    }
    Ok(cleaned)
}

pub fn atomic_write_bytes(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let parent = path
        .parent()
        .ok_or_else(|| format!("Path '{}' has no parent directory.", path.display()))?;
    fs::create_dir_all(parent)
        .map_err(|e| format!("Failed to create directory '{}': {e}", parent.display()))?;

    let filename = path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("file");
    let tmp_path = parent.join(format!("{filename}.{}.tmp", std::process::id()));

    {
        let mut file = fs::File::create(&tmp_path)
            .map_err(|e| format!("Failed to create temp file '{}': {e}", tmp_path.display()))?;
        file.write_all(bytes)
            .map_err(|e| format!("Failed to write temp file '{}': {e}", tmp_path.display()))?;
        file.sync_all()
            .map_err(|e| format!("Failed to flush temp file '{}': {e}", tmp_path.display()))?;
    }

    if let Err(first_err) = fs::rename(&tmp_path, path) {
        // Windows rename does not overwrite an existing file in some std/fs paths
        if path.exists() {
            let _ = fs::remove_file(path);
        }
        if let Err(second_err) = fs::rename(&tmp_path, path) {
            let _ = fs::remove_file(&tmp_path);
            return Err(format!(
                "Failed to replace '{}': {first_err}; retry failed: {second_err}",
                path.display()
            ));
        }
    }

    Ok(())
}

fn read_registry(base_dir: &Path) -> Result<BTreeMap<String, StoredPackMetaRecord>, String> {
    let path = registry_path(base_dir);
    if !path.exists() {
        return Ok(BTreeMap::new());
    }
    let raw = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read mods registry: {e}"))?;
    serde_json::from_str(&raw).map_err(|e| format!("Failed to parse mods registry: {e}"))
}

fn write_registry(
    base_dir: &Path,
    registry: &BTreeMap<String, StoredPackMetaRecord>,
) -> Result<(), String> {
    let bytes = serde_json::to_vec_pretty(registry)
        .map_err(|e| format!("Failed to serialize mods registry: {e}"))?;
    atomic_write_bytes(&registry_path(base_dir), &bytes)
}

pub fn list_saves(base_dir: &Path) -> Result<Vec<StoredSaveRow>, String> {
    let dir = saves_dir(base_dir);
    if !dir.exists() {
        return Ok(Vec::new());
    }
    let mut rows = Vec::new();
    for entry in fs::read_dir(&dir).map_err(|e| format!("Failed to read saves dir: {e}"))? {
        let entry = entry.map_err(|e| format!("Failed to read save entry: {e}"))?;
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let name = path.file_name().and_then(|s| s.to_str()).unwrap_or("");
        if !name.ends_with(".save.json") {
            continue;
        }
        let raw = match fs::read_to_string(&path) {
            Ok(s) => s,
            Err(_) => continue,
        };
        if let Ok(row) = serde_json::from_str::<StoredSaveRow>(&raw) {
            rows.push(row);
        }
    }
    Ok(rows)
}

pub fn read_save(base_dir: &Path, slot_id: &str) -> Result<Option<Value>, String> {
    let safe_id = sanitize_id(slot_id)?;
    let path = saves_dir(base_dir).join(format!("{safe_id}.save.json"));
    if !path.exists() {
        return Ok(None);
    }
    let raw = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read save '{safe_id}': {e}"))?;
    let row: StoredSaveRow = serde_json::from_str(&raw)
        .map_err(|e| format!("Failed to parse save '{safe_id}': {e}"))?;
    Ok(Some(row.envelope))
}

pub fn write_save(
    base_dir: &Path,
    slot_id: &str,
    kind: &str,
    envelope: Value,
) -> Result<(), String> {
    let safe_id = sanitize_id(slot_id)?;
    let row = StoredSaveRow {
        slot_id: safe_id.clone(),
        kind: kind.to_string(),
        envelope,
    };
    let bytes = serde_json::to_vec_pretty(&row)
        .map_err(|e| format!("Failed to serialize save '{safe_id}': {e}"))?;
    let path = saves_dir(base_dir).join(format!("{safe_id}.save.json"));
    atomic_write_bytes(&path, &bytes)
}

pub fn delete_save(base_dir: &Path, slot_id: &str) -> Result<(), String> {
    let safe_id = sanitize_id(slot_id)?;
    let path = saves_dir(base_dir).join(format!("{safe_id}.save.json"));
    if path.exists() {
        fs::remove_file(&path)
            .map_err(|e| format!("Failed to delete save '{safe_id}': {e}"))?;
    }
    Ok(())
}

pub fn read_chronicle(base_dir: &Path) -> Result<Option<Value>, String> {
    let path = chronicle_path(base_dir);
    if !path.exists() {
        return Ok(None);
    }
    let raw = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read chronicle.json: {e}"))?;
    let val: Value = serde_json::from_str(&raw)
        .map_err(|e| format!("Failed to parse chronicle.json: {e}"))?;
    Ok(Some(val))
}

pub fn write_chronicle(base_dir: &Path, chronicle: Value) -> Result<(), String> {
    let bytes = serde_json::to_vec_pretty(&chronicle)
        .map_err(|e| format!("Failed to serialize chronicle: {e}"))?;
    atomic_write_bytes(&chronicle_path(base_dir), &bytes)
}

pub fn list_stored_packs(base_dir: &Path) -> Result<Vec<StoredPackPayload>, String> {
    let registry = read_registry(base_dir)?;
    let mut out = Vec::new();
    for (id, meta) in registry {
        let Ok(safe_id) = sanitize_id(&id) else {
            continue;
        };
        let archive_path = mods_dir(base_dir).join(format!("{safe_id}.simpack"));
        if !archive_path.is_file() {
            // Skip missing archives (also covers metadata-only entries for unpacked folder mods)
            continue;
        }
        let bytes = match fs::read(&archive_path) {
            Ok(b) => b,
            Err(_) => continue,
        };
        out.push(StoredPackPayload {
            id: meta.id,
            name: meta.name,
            version: meta.version,
            author: meta.author,
            description: meta.description,
            license: meta.license,
            sha256: meta.sha256,
            pack_type: meta.pack_type,
            enabled: meta.enabled,
            load_order: meta.load_order,
            content_warnings: meta.content_warnings,
            overrides: meta.overrides,
            installed_at_iso: meta.installed_at_iso,
            acknowledged_warnings: meta.acknowledged_warnings,
            zip_base64: BASE64.encode(bytes),
        });
    }
    out.sort_by(|a, b| a.load_order.cmp(&b.load_order).then_with(|| a.id.cmp(&b.id)));
    Ok(out)
}

pub fn store_pack(base_dir: &Path, payload: StoredPackPayload) -> Result<(), String> {
    let safe_id = sanitize_id(&payload.id)?;
    let bytes = BASE64
        .decode(payload.zip_base64.as_bytes())
        .map_err(|e| format!("Invalid base64 archive for pack '{safe_id}': {e}"))?;
    if bytes.len() as u64 > MAX_PACK_BYTES {
        return Err(format!(
            "Pack '{safe_id}' exceeds maximum archive size ({MAX_PACK_BYTES} bytes)."
        ));
    }

    let archive_path = mods_dir(base_dir).join(format!("{safe_id}.simpack"));
    atomic_write_bytes(&archive_path, &bytes)?;

    let mut registry = read_registry(base_dir)?;
    registry.insert(
        safe_id.clone(),
        StoredPackMetaRecord {
            id: safe_id,
            name: payload.name,
            version: payload.version,
            author: payload.author,
            description: payload.description,
            license: payload.license,
            sha256: payload.sha256,
            pack_type: payload.pack_type,
            enabled: payload.enabled,
            load_order: payload.load_order,
            content_warnings: payload.content_warnings,
            overrides: payload.overrides,
            installed_at_iso: payload.installed_at_iso,
            acknowledged_warnings: payload.acknowledged_warnings,
        },
    );
    write_registry(base_dir, &registry)
}

pub fn update_pack_meta(
    base_dir: &Path,
    id: &str,
    patch: PackMetaPatch,
) -> Result<(), String> {
    let safe_id = sanitize_id(id)?;
    let mut registry = read_registry(base_dir)?;
    let entry = registry.entry(safe_id.clone()).or_insert_with(|| StoredPackMetaRecord {
        id: safe_id.clone(),
        name: safe_id.clone(),
        version: "0.0.0".to_string(),
        author: "local".to_string(),
        description: String::new(),
        license: String::new(),
        sha256: String::new(),
        pack_type: "global".to_string(),
        enabled: true,
        load_order: 100,
        content_warnings: Vec::new(),
        overrides: Vec::new(),
        installed_at_iso: String::new(),
        acknowledged_warnings: Vec::new(),
    });
    if let Some(enabled) = patch.enabled {
        entry.enabled = enabled;
    }
    if let Some(load_order) = patch.load_order {
        entry.load_order = load_order;
    }
    if let Some(ack) = patch.acknowledged_warnings {
        entry.acknowledged_warnings = ack;
    }
    write_registry(base_dir, &registry)
}

pub fn remove_pack(base_dir: &Path, id: &str) -> Result<(), String> {
    let safe_id = sanitize_id(id)?;
    let archive_path = mods_dir(base_dir).join(format!("{safe_id}.simpack"));
    if archive_path.exists() {
        fs::remove_file(&archive_path)
            .map_err(|e| format!("Failed to remove pack '{safe_id}': {e}"))?;
    }
    let mut registry = read_registry(base_dir)?;
    registry.remove(&safe_id);
    write_registry(base_dir, &registry)
}

fn collect_folder_files(
    root: &Path,
    current: &Path,
    total_bytes: &mut u64,
    out: &mut Vec<FolderModFilePayload>,
) -> Result<(), String> {
    for entry in fs::read_dir(current)
        .map_err(|e| format!("Failed to scan folder '{}': {e}", current.display()))?
    {
        let entry = entry.map_err(|e| format!("Failed to read dir entry: {e}"))?;
        let name = entry.file_name().to_string_lossy().to_string();
        if matches!(name.as_str(), ".git" | "node_modules" | ".DS_Store" | "Thumbs.db") {
            continue;
        }
        let path = entry.path();
        if path.is_dir() {
            collect_folder_files(root, &path, total_bytes, out)?;
        } else if path.is_file() {
            let meta = fs::metadata(&path)
                .map_err(|e| format!("Failed to stat '{}': {e}", path.display()))?;
            *total_bytes = total_bytes.saturating_add(meta.len());
            if *total_bytes > MAX_FOLDER_MOD_BYTES {
                return Err(format!(
                    "Unpacked mod folder '{}' exceeds {MAX_FOLDER_MOD_BYTES} byte limit.",
                    root.display()
                ));
            }
            let rel = path
                .strip_prefix(root)
                .map_err(|e| format!("Failed to compute relative path: {e}"))?
                .to_string_lossy()
                .replace('\\', "/");
            let bytes = fs::read(&path)
                .map_err(|e| format!("Failed to read '{}': {e}", path.display()))?;
            out.push(FolderModFilePayload {
                path: rel,
                data_base64: BASE64.encode(bytes),
            });
        }
    }
    Ok(())
}

pub fn list_unpacked_folder_mods(
    base_dir: &Path,
) -> Result<Vec<UnpackedFolderModPayload>, String> {
    let dir = mods_dir(base_dir);
    if !dir.exists() {
        return Ok(Vec::new());
    }
    let registry_meta = read_registry(base_dir)?;
    let mut folders = Vec::new();
    for entry in fs::read_dir(&dir).map_err(|e| format!("Failed to scan mods dir: {e}"))? {
        let entry = entry.map_err(|e| format!("Failed to read mods entry: {e}"))?;
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let folder_name = entry.file_name().to_string_lossy().to_string();
        if matches!(folder_name.as_str(), ".git" | "node_modules") || folder_name.starts_with('.')
        {
            continue;
        }
        if !path.join("manifest.yaml").is_file() && !path.join("manifest.yml").is_file() {
            continue;
        }
        let mut files = Vec::new();
        let mut total_bytes = 0u64;
        if collect_folder_files(&path, &path, &mut total_bytes, &mut files).is_err() {
            continue;
        }
        files.sort_by(|a, b| a.path.cmp(&b.path));
        folders.push(UnpackedFolderModPayload {
            folder_name,
            files,
            registry_meta: registry_meta.clone(),
        });
    }
    folders.sort_by(|a, b| a.folder_name.cmp(&b.folder_name));
    Ok(folders)
}

pub fn classify_and_read_opened_file(path: &Path) -> Result<Option<OpenedFilePayload>, String> {
    if !path.is_file() {
        return Ok(None);
    }
    let filename = match path.file_name().and_then(|s| s.to_str()) {
        Some(n) => n.to_string(),
        None => return Ok(None),
    };
    let lower = filename.to_ascii_lowercase();
    let (kind, limit) = if lower.ends_with(".simpack") || lower.ends_with(".zip") {
        ("pack", MAX_PACK_BYTES)
    } else if lower.ends_with(".simsave.json") || lower.ends_with(".simsave") {
        ("save", MAX_SAVE_BYTES)
    } else {
        return Ok(None);
    };

    let meta = fs::metadata(path)
        .map_err(|e| format!("Failed to inspect '{}': {e}", path.display()))?;
    if meta.len() > limit {
        return Err(format!(
            "File '{filename}' exceeds maximum allowed size ({limit} bytes)."
        ));
    }
    let bytes =
        fs::read(path).map_err(|e| format!("Failed to read '{}': {e}", path.display()))?;
    Ok(Some(OpenedFilePayload {
        filename,
        kind: kind.to_string(),
        data_base64: BASE64.encode(bytes),
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::sync::atomic::{AtomicUsize, Ordering};

    static COUNTER: AtomicUsize = AtomicUsize::new(0);

    fn make_temp_dir(prefix: &str) -> PathBuf {
        let idx = COUNTER.fetch_add(1, Ordering::SeqCst);
        let dir = std::env::temp_dir().join(format!(
            "hearth_horizon_test_{prefix}_{}_{idx}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&dir);
        ensure_dirs(&dir).expect("ensure_dirs");
        dir
    }

    #[test]
    fn save_crud_atomic_overwrite_and_delete() {
        let dir = make_temp_dir("saves");
        let env1 = json!({ "schemaVersion": 1, "slotId": "manual_1", "label": "First" });
        let env2 = json!({ "schemaVersion": 1, "slotId": "manual_1", "label": "Second" });

        write_save(&dir, "manual_1", "manual", env1).expect("write first");
        assert_eq!(
            read_save(&dir, "manual_1").unwrap().unwrap()["label"],
            json!("First")
        );

        write_save(&dir, "manual_1", "manual", env2).expect("overwrite");
        let list = list_saves(&dir).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].envelope["label"], json!("Second"));

        delete_save(&dir, "manual_1").expect("delete");
        assert!(read_save(&dir, "manual_1").unwrap().is_none());
        assert!(list_saves(&dir).unwrap().is_empty());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn rejects_path_traversal_identifiers() {
        assert!(sanitize_id("").is_err());
        assert!(sanitize_id("..").is_err());
        assert!(sanitize_id("../evil").is_err());
        assert!(sanitize_id("a/b").is_err());
        assert!(sanitize_id("a\\b").is_err());
        assert!(sanitize_id(".hidden").is_err());
        assert!(sanitize_id("manual_1").is_ok());
        assert!(sanitize_id("core.my-mod_2").is_ok());
    }

    #[test]
    fn chronicle_round_trip() {
        let dir = make_temp_dir("chronicle");
        assert!(read_chronicle(&dir).unwrap().is_none());

        let c = json!({ "schemaVersion": 1, "totalRunsCompleted": 4, "unlockedCgs": ["dawn"] });
        write_chronicle(&dir, c.clone()).expect("write chronicle");
        assert_eq!(read_chronicle(&dir).unwrap(), Some(c));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn simpack_store_list_update_meta_and_remove() {
        let dir = make_temp_dir("packs");
        let payload = StoredPackPayload {
            id: "sample_runecraft".to_string(),
            name: "Runecraft".to_string(),
            version: "1.0.0".to_string(),
            author: "Tester".to_string(),
            description: "Adds Runecraft".to_string(),
            license: "MIT".to_string(),
            sha256: "abc123".to_string(),
            pack_type: "global".to_string(),
            enabled: true,
            load_order: 2,
            content_warnings: vec!["slice-of-life".to_string()],
            overrides: vec![],
            installed_at_iso: "2026-12-28T00:00:00Z".to_string(),
            acknowledged_warnings: vec!["slice-of-life".to_string()],
            zip_base64: BASE64.encode(b"PK\x03\x04dummy-zip"),
        };

        store_pack(&dir, payload).expect("store_pack");
        let listed = list_stored_packs(&dir).unwrap();
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].id, "sample_runecraft");
        assert!(listed[0].enabled);

        update_pack_meta(
            &dir,
            "sample_runecraft",
            PackMetaPatch {
                enabled: Some(false),
                load_order: Some(5),
                acknowledged_warnings: Some(vec![]),
            },
        )
        .expect("update_pack_meta");

        let updated = list_stored_packs(&dir).unwrap();
        assert!(!updated[0].enabled);
        assert_eq!(updated[0].load_order, 5);
        assert!(updated[0].acknowledged_warnings.is_empty());

        remove_pack(&dir, "sample_runecraft").expect("remove_pack");
        assert!(list_stored_packs(&dir).unwrap().is_empty());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn scans_unpacked_folder_mods_and_ignores_non_mod_dirs() {
        let dir = make_temp_dir("folder_mods");
        let mod_root = mods_dir(&dir).join("my_mod");
        fs::create_dir_all(mod_root.join("definitions")).unwrap();
        fs::create_dir_all(mod_root.join(".git")).unwrap();
        fs::write(mod_root.join("manifest.yaml"), "id: my_mod\nname: My Mod\n").unwrap();
        fs::write(mod_root.join("definitions/skills.yaml"), "skills: []\n").unwrap();
        fs::write(mod_root.join(".git/HEAD"), "ref: refs/heads/main\n").unwrap();

        // Directory without manifest.yaml should be ignored
        fs::create_dir_all(mods_dir(&dir).join("notes")).unwrap();
        fs::write(mods_dir(&dir).join("notes/readme.txt"), "hello").unwrap();

        // Toggle entry persisted in registry.json for folder mod
        update_pack_meta(
            &dir,
            "my_mod",
            PackMetaPatch {
                enabled: Some(false),
                load_order: None,
                acknowledged_warnings: Some(vec!["slice-of-life".to_string()]),
            },
        )
        .unwrap();

        let scanned = list_unpacked_folder_mods(&dir).unwrap();
        assert_eq!(scanned.len(), 1);
        assert_eq!(scanned[0].folder_name, "my_mod");
        let paths: Vec<&str> = scanned[0].files.iter().map(|f| f.path.as_str()).collect();
        assert_eq!(paths, vec!["definitions/skills.yaml", "manifest.yaml"]);
        assert_eq!(scanned[0].registry_meta["my_mod"].enabled, false);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn classifies_opened_files_accurately() {
        let dir = make_temp_dir("opened");
        let pack_path = dir.join("cool.simpack");
        let save_json_path = dir.join("hearth.simsave.json");
        let save_ext_path = dir.join("hearth.simsave");
        let text_path = dir.join("notes.txt");

        fs::write(&pack_path, b"zipbytes").unwrap();
        fs::write(&save_json_path, b"{}").unwrap();
        fs::write(&save_ext_path, b"{}").unwrap();
        fs::write(&text_path, b"ignore").unwrap();

        assert_eq!(
            classify_and_read_opened_file(&pack_path).unwrap().unwrap().kind,
            "pack"
        );
        assert_eq!(
            classify_and_read_opened_file(&save_json_path).unwrap().unwrap().kind,
            "save"
        );
        assert_eq!(
            classify_and_read_opened_file(&save_ext_path).unwrap().unwrap().kind,
            "save"
        );
        assert!(classify_and_read_opened_file(&text_path).unwrap().is_none());

        let _ = fs::remove_dir_all(&dir);
    }
}
