//! The Ollama embedder against a real Ollama, named by `OLLAMA_URL` (for
//! example `http://localhost:11434`) with `nomic-embed-text:v1.5` pulled.
//! Skipped, and passing, when `OLLAMA_URL` is unset, so CI needs no Ollama.

use lelastslice_server::concepts::embed::{EmbedConfig, Embedder as _, HttpEmbedder, Task};

fn cosine(a: &[f32], b: &[f32]) -> f32 {
    let dot: f32 = a.iter().zip(b).map(|(x, y)| x * y).sum();
    let norm = |v: &[f32]| v.iter().map(|x| x * x).sum::<f32>().sqrt();
    dot / (norm(a) * norm(b))
}

#[tokio::test]
async fn nomic_through_a_real_ollama_puts_a_paraphrase_nearer_than_a_stranger() {
    let Ok(url) = std::env::var("OLLAMA_URL") else {
        eprintln!("skipped: OLLAMA_URL is not set");
        return;
    };
    let config = EmbedConfig::from_lookup(|k| match k {
        "EMBEDDINGS_URL" => Some(url.clone()),
        "EMBEDDINGS_TIMEOUT_MS" => Some("60000".to_owned()),
        _ => None,
    })
    .unwrap()
    .unwrap();
    let e = HttpEmbedder::new(config).unwrap();
    let docs = e
        .embed(
            &[
                "The logarithm turns a product into a sum: log(a * b) = log(a) + log(b)."
                    .to_owned(),
                "A sourdough loaf needs flour, water, salt and a starter.".to_owned(),
            ],
            Task::Document,
        )
        .await
        .unwrap();
    assert_eq!(
        docs[0].len(),
        768,
        "nomic-embed-text v1.5 has 768 dimensions"
    );
    let q = e
        .embed(
            &["Why does a log change multiplication into addition?".to_owned()],
            Task::Query,
        )
        .await
        .unwrap();
    let (near, far) = (cosine(&q[0], &docs[0]), cosine(&q[0], &docs[1]));
    assert!(near > far, "near {near}, far {far}");
}
