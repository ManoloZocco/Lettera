use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use tokio::sync::RwLock;
use iroh::{protocol::Router, Endpoint, endpoint::presets};
use iroh_gossip::Gossip;

/// Global P2P network state
static NETWORK: Lazy<RwLock<Option<NetworkState>>> = Lazy::new(|| RwLock::new(None));

pub struct NetworkState {
    endpoint: Endpoint,
    gossip: Arc<Gossip>,
    router: Router,
    space_id: String,
    running: Arc<AtomicBool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PeerInfo {
    pub id: String,
    pub connected: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct SyncStatus {
    pub space_id: Option<String>,
    pub peer_count: usize,
    pub running: bool,
}

/// Start a new sync space (creates endpoint + gossip topic)
#[tauri::command]
pub async fn sync_start() -> Result<String, String> {
    log::info!("[P2P] sync_start called");
    
    let mut network = NETWORK.write().await;
    if network.is_some() {
        log::warn!("[P2P] Sync already running");
        return Err("Sync already running".to_string());
    }

    log::info!("[P2P] Binding endpoint with N0 preset...");
    
    // Bind endpoint with default relay
    let endpoint = Endpoint::bind(presets::N0)
        .await
        .map_err(|e| {
            log::error!("[P2P] Failed to bind endpoint: {}", e);
            format!("Failed to bind endpoint: {}", e)
        })?;

    let endpoint_id = endpoint.id().to_string();
    log::info!("[P2P] Endpoint bound successfully, ID: {}", endpoint_id);

    log::info!("[P2P] Spawning gossip protocol...");
    
    // Build gossip protocol
    let gossip = Gossip::builder().spawn(endpoint.clone());
    let gossip = Arc::new(gossip);
    log::info!("[P2P] Gossip protocol spawned");

    log::info!("[P2P] Setting up router with ALPN...");
    
    // Setup router
    let router = Router::builder(endpoint.clone())
        .accept(iroh_gossip::ALPN, gossip.clone())
        .spawn();
    log::info!("[P2P] Router configured");

    // Generate space ID (topic for gossip)
    let space_id = uuid::Uuid::new_v4().to_string();
    log::info!("[P2P] Generated space ID: {}", space_id);

    let state = NetworkState {
        endpoint,
        gossip,
        router,
        space_id: space_id.clone(),
        running: Arc::new(AtomicBool::new(true)),
    };

    *network = Some(state);
    log::info!("[P2P] Network state stored, sync_start complete");

    Ok(space_id)
}

/// Join an existing sync space
#[tauri::command]
pub async fn sync_join(space_id: String) -> Result<(), String> {
    log::info!("[P2P] sync_join called with space_id: {}", space_id);
    
    let mut network = NETWORK.write().await;
    if network.is_some() {
        log::warn!("[P2P] Sync already running");
        return Err("Sync already running".to_string());
    }

    log::info!("[P2P] Binding endpoint for join...");
    
    // Bind endpoint
    let endpoint = Endpoint::bind(presets::N0)
        .await
        .map_err(|e| {
            log::error!("[P2P] Failed to bind endpoint: {}", e);
            format!("Failed to bind endpoint: {}", e)
        })?;

    let endpoint_id = endpoint.id().to_string();
    log::info!("[P2P] Endpoint bound, joining space {} as {}", space_id, endpoint_id);

    log::info!("[P2P] Spawning gossip protocol...");
    
    // Build gossip protocol
    let gossip = Gossip::builder().spawn(endpoint.clone());
    let gossip = Arc::new(gossip);
    log::info!("[P2P] Gossip protocol spawned");

    log::info!("[P2P] Setting up router...");
    
    // Setup router
    let router = Router::builder(endpoint.clone())
        .accept(iroh_gossip::ALPN, gossip.clone())
        .spawn();
    log::info!("[P2P] Router configured");

    let state = NetworkState {
        endpoint,
        gossip,
        router,
        space_id,
        running: Arc::new(AtomicBool::new(true)),
    };

    *network = Some(state);
    log::info!("[P2P] sync_join complete");

    Ok(())
}

/// Get list of connected peers
#[tauri::command]
pub async fn sync_peers() -> Result<Vec<PeerInfo>, String> {
    log::debug!("[P2P] sync_peers called");
    
    let network = NETWORK.read().await;
    
    match network.as_ref() {
        Some(state) => {
            log::debug!("[P2P] Network state exists, space_id: {}", state.space_id);
            // TODO: Get actual peers from gossip subscription
            // For now, return empty list
            log::debug!("[P2P] Returning empty peer list (not implemented yet)");
            Ok(vec![])
        }
        None => {
            log::debug!("[P2P] Network state is None");
            Ok(vec![])
        }
    }
}

/// Get current sync status
#[tauri::command]
pub async fn sync_status() -> Result<SyncStatus, String> {
    log::debug!("[P2P] sync_status called");
    
    let network = NETWORK.read().await;
    
    match network.as_ref() {
        Some(state) => {
            let running = state.running.load(Ordering::Relaxed);
            log::debug!("[P2P] Network running: {}, space_id: {}", running, state.space_id);
            Ok(SyncStatus {
                space_id: Some(state.space_id.clone()),
                peer_count: 0, // TODO: Get from gossip
                running,
            })
        }
        None => {
            log::debug!("[P2P] Network state is None");
            Ok(SyncStatus {
                space_id: None,
                peer_count: 0,
                running: false,
            })
        }
    }
}
