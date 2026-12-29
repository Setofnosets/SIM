use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use serde_json::json;
use std::path::PathBuf;
use std::sync::mpsc::{self, RecvTimeoutError};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

pub struct ModsWatcherGuard {
    _watcher: RecommendedWatcher,
}

pub fn start_mods_watcher(app: AppHandle, mods_dir: PathBuf) -> Result<ModsWatcherGuard, String> {
    let (tx, rx) = mpsc::channel::<notify::Result<notify::Event>>();

    let mut watcher = notify::recommended_watcher(move |res| {
        let _ = tx.send(res);
    })
    .map_err(|e| format!("Failed to initialize mods directory watcher: {e}"))?;

    watcher
        .watch(&mods_dir, RecursiveMode::Recursive)
        .map_err(|e| format!("Failed to watch mods directory '{}': {e}", mods_dir.display()))?;

    let emitted_dir = mods_dir.to_string_lossy().to_string();
    thread::Builder::new()
        .name("mods-watcher-debounce".to_string())
        .spawn(move || {
            let debounce = Duration::from_millis(350);
            let mut dirty = false;

            loop {
                let recv = if dirty {
                    rx.recv_timeout(debounce)
                } else {
                    rx.recv().map_err(|_| RecvTimeoutError::Disconnected)
                };

                match recv {
                    Ok(Ok(event)) => {
                        let relevant = event.paths.iter().any(|p| {
                            let name = p
                                .file_name()
                                .and_then(|s| s.to_str())
                                .unwrap_or("");
                            name != "registry.json" && !name.ends_with(".tmp")
                        });
                        if relevant {
                            dirty = true;
                        }
                    }
                    Ok(Err(_)) => {}
                    Err(RecvTimeoutError::Timeout) => {
                        if dirty {
                            dirty = false;
                            let _ = app.emit(
                                "hearth://mods-changed",
                                json!({ "modsDir": emitted_dir }),
                            );
                        }
                    }
                    Err(RecvTimeoutError::Disconnected) => break,
                }
            }
        })
        .map_err(|e| format!("Failed to spawn mods watcher thread: {e}"))?;

    Ok(ModsWatcherGuard { _watcher: watcher })
}
