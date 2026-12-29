mod storage;
#[cfg(desktop)]
mod watcher;

use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use serde_json::Value;
use std::path::PathBuf;
use std::sync::Mutex;
use storage::{
    OpenedFilePayload, PackMetaPatch, StoredPackPayload, StoredSaveRow, UnpackedFolderModPayload,
};
use tauri::{AppHandle, Manager, State};

struct PendingOpenedFiles(Mutex<Vec<PathBuf>>);

fn resolve_app_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data directory: {e}"))
}

#[tauri::command]
fn storage_init(app: AppHandle) -> Result<(), String> {
    let base = resolve_app_data_dir(&app)?;
    storage::ensure_dirs(&base)
}

#[tauri::command]
fn storage_list_saves(app: AppHandle) -> Result<Vec<StoredSaveRow>, String> {
    let base = resolve_app_data_dir(&app)?;
    storage::list_saves(&base)
}

#[tauri::command]
fn storage_read_save(app: AppHandle, slot_id: String) -> Result<Option<Value>, String> {
    let base = resolve_app_data_dir(&app)?;
    storage::read_save(&base, &slot_id)
}

#[tauri::command]
fn storage_write_save(
    app: AppHandle,
    slot_id: String,
    kind: String,
    envelope: Value,
) -> Result<(), String> {
    let base = resolve_app_data_dir(&app)?;
    storage::write_save(&base, &slot_id, &kind, envelope)
}

#[tauri::command]
fn storage_delete_save(app: AppHandle, slot_id: String) -> Result<(), String> {
    let base = resolve_app_data_dir(&app)?;
    storage::delete_save(&base, &slot_id)
}

#[tauri::command]
fn storage_read_chronicle(app: AppHandle) -> Result<Option<Value>, String> {
    let base = resolve_app_data_dir(&app)?;
    storage::read_chronicle(&base)
}

#[tauri::command]
fn storage_write_chronicle(app: AppHandle, chronicle: Value) -> Result<(), String> {
    let base = resolve_app_data_dir(&app)?;
    storage::write_chronicle(&base, chronicle)
}

#[tauri::command]
fn storage_list_stored_packs(app: AppHandle) -> Result<Vec<StoredPackPayload>, String> {
    let base = resolve_app_data_dir(&app)?;
    storage::list_stored_packs(&base)
}

#[tauri::command]
fn storage_store_pack(app: AppHandle, payload: StoredPackPayload) -> Result<(), String> {
    let base = resolve_app_data_dir(&app)?;
    storage::store_pack(&base, payload)
}

#[tauri::command]
fn storage_update_pack_meta(
    app: AppHandle,
    id: String,
    patch: PackMetaPatch,
) -> Result<(), String> {
    let base = resolve_app_data_dir(&app)?;
    storage::update_pack_meta(&base, &id, patch)
}

#[tauri::command]
fn storage_remove_pack(app: AppHandle, id: String) -> Result<(), String> {
    let base = resolve_app_data_dir(&app)?;
    storage::remove_pack(&base, &id)
}

#[tauri::command]
fn storage_list_folder_mods(app: AppHandle) -> Result<Vec<UnpackedFolderModPayload>, String> {
    let base = resolve_app_data_dir(&app)?;
    storage::list_unpacked_folder_mods(&base)
}

#[tauri::command]
fn storage_get_mods_dir(app: AppHandle) -> Result<String, String> {
    let base = resolve_app_data_dir(&app)?;
    storage::ensure_dirs(&base)?;
    Ok(storage::mods_dir(&base).to_string_lossy().to_string())
}

#[tauri::command]
fn native_open_mods_dir(app: AppHandle) -> Result<String, String> {
    let base = resolve_app_data_dir(&app)?;
    storage::ensure_dirs(&base)?;
    let dir = storage::mods_dir(&base);
    let dir_str = dir.to_string_lossy().to_string();
    #[cfg(desktop)]
    {
        use tauri_plugin_opener::OpenerExt;
        app.opener()
            .open_path(&dir_str, None::<&str>)
            .map_err(|e| format!("Failed to open mods directory: {e}"))?;
    }
    Ok(dir_str)
}

#[tauri::command]
async fn native_export_file(
    app: AppHandle,
    filename: String,
    data_base64: String,
) -> Result<Option<String>, String> {
    let safe_name = storage::sanitize_filename(&filename)?;
    let bytes = BASE64
        .decode(data_base64.as_bytes())
        .map_err(|e| format!("Invalid export data: {e}"))?;

    #[cfg(desktop)]
    {
        use tauri_plugin_dialog::DialogExt;
        let app_clone = app.clone();
        let chosen = tauri::async_runtime::spawn_blocking(move || {
            let mut dialog = app_clone.dialog().file().set_file_name(&safe_name);
            let lower = safe_name.to_ascii_lowercase();
            if lower.ends_with(".simpack") || lower.ends_with(".zip") {
                dialog = dialog.add_filter("Mod Pack Archive", &["simpack", "zip"]);
            } else if lower.ends_with(".simsave.json")
                || lower.ends_with(".simsave")
                || lower.ends_with(".json")
            {
                dialog = dialog.add_filter("Portable Save", &["json", "simsave"]);
            }
            dialog.blocking_save_file()
        })
        .await
        .map_err(|e| format!("Save dialog task failed: {e}"))?;

        let Some(file_path) = chosen else {
            return Ok(None);
        };
        let path = file_path
            .into_path()
            .map_err(|e| format!("Invalid save destination path: {e}"))?;
        storage::atomic_write_bytes(&path, &bytes)?;
        Ok(Some(path.to_string_lossy().to_string()))
    }

    #[cfg(not(desktop))]
    {
        let base = resolve_app_data_dir(&app)?;
        let out_path = base.join("exports").join(safe_name);
        storage::atomic_write_bytes(&out_path, &bytes)?;
        Ok(Some(out_path.to_string_lossy().to_string()))
    }
}

#[tauri::command]
fn consume_pending_opened_files(
    pending: State<'_, PendingOpenedFiles>,
) -> Result<Vec<OpenedFilePayload>, String> {
    let paths: Vec<PathBuf> = {
        let mut guard = pending
            .0
            .lock()
            .map_err(|_| "Pending file queue lock poisoned.".to_string())?;
        std::mem::take(&mut *guard)
    };
    let mut payloads = Vec::new();
    for path in paths {
        if let Some(payload) = storage::classify_and_read_opened_file(&path)? {
            payloads.push(payload);
        }
    }
    Ok(payloads)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(PendingOpenedFiles(Mutex::new(Vec::new())))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            storage_init,
            storage_list_saves,
            storage_read_save,
            storage_write_save,
            storage_delete_save,
            storage_read_chronicle,
            storage_write_chronicle,
            storage_list_stored_packs,
            storage_store_pack,
            storage_update_pack_meta,
            storage_remove_pack,
            storage_list_folder_mods,
            storage_get_mods_dir,
            native_open_mods_dir,
            native_export_file,
            consume_pending_opened_files,
        ])
        .setup(|app| {
            let base = resolve_app_data_dir(app.handle())?;
            storage::ensure_dirs(&base)?;

            // Capture .simpack / .simsave CLI args passed via OS file associations
            let initial_paths: Vec<PathBuf> = std::env::args_os()
                .skip(1)
                .map(PathBuf::from)
                .filter(|p| {
                    matches!(
                        storage::classify_and_read_opened_file(p),
                        Ok(Some(_))
                    )
                })
                .collect();
            if !initial_paths.is_empty() {
                let pending = app.state::<PendingOpenedFiles>();
                if let Ok(mut guard) = pending.0.lock() {
                    guard.extend(initial_paths);
                };
            }

            #[cfg(desktop)]
            {
                let mods_path = storage::mods_dir(&base);
                if let Ok(guard) = watcher::start_mods_watcher(app.handle().clone(), mods_path) {
                    app.manage(guard);
                }
            }

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Hearth & Horizon Tauri application");

    app.run(|_app_handle, _event| {
        #[cfg(any(target_os = "macos", target_os = "ios"))]
        if let tauri::RunEvent::Opened { urls } = _event {
            use tauri::Emitter;
            let mut added = false;
            let pending = _app_handle.state::<PendingOpenedFiles>();
            if let Ok(mut guard) = pending.0.lock() {
                for url in urls {
                    if let Ok(path) = url.to_file_path() {
                        guard.push(path);
                        added = true;
                    }
                }
            }
            if added {
                let _ = _app_handle.emit("hearth://file-opened", ());
            }
        }
    });
}
