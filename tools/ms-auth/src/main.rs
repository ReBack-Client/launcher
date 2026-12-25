//! Single-use process owned by Electron. The only input/output is anonymous pipes.
use serde_json::{json, Value};
use std::io::{self, Read, Write};
use std::time::{Duration, Instant};
const ID: &str = match option_env!("REBACK_MS_CLIENT_ID") { Some(id) => id, None => "" };
const SCOPE: &str = "XboxLive.signin offline_access";
const DEVICE: &str = "https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode";
const TOKEN: &str = "https://login.microsoftonline.com/consumers/oauth2/v2.0/token";
const ENT: &str = "https://api.minecraftservices.com/entitlements/mcstore";
const PROFILE: &str = "https://api.minecraftservices.com/minecraft/profile";
const JOIN: &str = "https://sessionserver.mojang.com/session/minecraft/join";
type Res<T> = Result<T, &'static str>;
fn emit(out: Value) -> Res<()> {
    let mut pipe = io::stdout().lock();
    writeln!(pipe, "{out}")
        .and_then(|_| pipe.flush())
        .map_err(|_| "cancelled")
}
fn field<'a>(v: &'a Value, k: &str) -> Res<&'a str> {
    v[k].as_str()
        .filter(|s| !s.is_empty() && s.len() < 16384)
        .ok_or("unavailable")
}
fn read_json(r: ureq::Response) -> Res<Value> {
    serde_json::from_reader(r.into_reader().take(262144)).map_err(|_| "unavailable")
}
fn parse(response: Result<ureq::Response, ureq::Error>) -> Res<Value> {
    match response {
        Ok(r) if r.status() == 200 => read_json(r),
        Err(ureq::Error::Status(429, _)) => Err("rate_limit"),
        Err(ureq::Error::Status(401, _)) => Err("reauth"),
        Err(ureq::Error::Status(403 | 404, _)) => Err("forbidden"),
        _ => Err("unavailable"),
    }
}
fn poll_error(code: &str, interval: &mut u64) -> Res<()> {
    match code {
        "authorization_pending" => Ok(()),
        "slow_down" => {
            *interval += 5;
            Ok(())
        }
        "expired_token" => Err("expired"),
        "access_denied" | "authorization_declined" => Err("cancelled"),
        "invalid_grant" | "bad_verification_code" => Err("reauth"),
        _ => Err("unavailable"),
    }
}
fn acquire(a: &ureq::Agent, refresh: Option<&str>) -> Res<Value> {
    if let Some(value) = refresh {
        return match a.post(TOKEN).send_form(&[
            ("client_id", ID),
            ("grant_type", "refresh_token"),
            ("refresh_token", value),
            ("scope", SCOPE),
        ]) {
            Err(ureq::Error::Status(400, _)) => Err("reauth"),
            r => parse(r),
        };
    }
    let device = parse(
        a.post(DEVICE)
            .send_form(&[("client_id", ID), ("scope", SCOPE)]),
    )?;
    if field(&device, "verification_uri")?.trim_end_matches('/') != "https://www.microsoft.com/link" {
        return Err("unavailable");
    }
    let code = field(&device, "user_code")?;
    let secret = field(&device, "device_code")?;
    let seconds = device["expires_in"]
        .as_u64()
        .ok_or("unavailable")?
        .min(1800);
    let mut interval = device["interval"].as_u64().unwrap_or(5).max(1);
    let until = Instant::now() + Duration::from_secs(seconds);
    if code.len() > 20 || !code.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-') {
        return Err("unavailable");
    }
    emit(json!({"event":"device","code":code,"seconds":seconds}))?;
    loop {
        if until.saturating_duration_since(Instant::now()).as_secs() < interval {
            return Err("expired");
        }
        std::thread::sleep(Duration::from_secs(interval));
        if Instant::now() >= until {
            return Err("expired");
        }
        let r = a.post(TOKEN).send_form(&[
            ("client_id", ID),
            ("grant_type", "urn:ietf:params:oauth:grant-type:device_code"),
            ("device_code", secret),
        ]);
        match r {
            Err(ureq::Error::Status(400, r)) => {
                poll_error(field(&read_json(r)?, "error")?, &mut interval)?
            }
            other => return parse(other),
        }
    }
}
fn authenticate(a: &ureq::Agent, refresh: Option<&str>) -> Res<Value> {
    let ms = acquire(a, refresh)?;
    let access = field(&ms, "access_token")?;
    let rotated = field(&ms, "refresh_token")
        .ok()
        .or(refresh)
        .ok_or("reauth")?;
    emit(json!({"event":"rotated","refresh":rotated}))?;
    let xbox=parse(a.post("https://user.auth.xboxlive.com/user/authenticate").send_json(json!({
        "Properties":{"AuthMethod":"RPS","SiteName":"user.auth.xboxlive.com","RpsTicket":format!("d={access}")},
        "RelyingParty":"http://auth.xboxlive.com","TokenType":"JWT"
    })))?;
    let xsts = match a
        .post("https://xsts.auth.xboxlive.com/xsts/authorize")
        .send_json(json!({
            "Properties":{"SandboxId":"RETAIL","UserTokens":[field(&xbox,"Token")?]},
            "RelyingParty":"rp://api.minecraftservices.com/","TokenType":"JWT"
        })) {
        Err(ureq::Error::Status(401, _)) => return Err("xbox"),
        r => parse(r)?,
    };
    let hash = field(&xsts["DisplayClaims"]["xui"][0], "uhs")?;
    let ticket = field(&xsts, "Token")?;
    let mc = parse(
        a.post("https://api.minecraftservices.com/authentication/login_with_xbox")
            .send_json(json!({"identityToken":format!("XBL3.0 x={hash};{ticket}")})),
    )?;
    let token = field(&mc, "access_token")?;
    let get = |url: &str| {
        parse(
            a.get(url)
                .set("Authorization", &format!("Bearer {token}"))
                .call(),
        )
    };
    let ent = get(ENT)?;
    if !ent["items"].as_array().is_some_and(|items| {
        items.iter().any(|i| {
            matches!(
                i["name"].as_str(),
                Some("game_minecraft" | "product_minecraft")
            )
        })
    }) {
        return Err("forbidden");
    }
    let profile = get(PROFILE)?;
    let uuid = field(&profile, "id")?;
    let name = field(&profile, "name")?;
    if uuid.len() != 32
        || !uuid.bytes().all(|b| b.is_ascii_hexdigit())
        || !(3..=16).contains(&name.len())
        || !name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
    {
        return Err("profile_mismatch");
    }
    Ok(
        json!({"token":token,"uuid":uuid.to_ascii_lowercase(),"name":name,
        "seconds":mc["expires_in"].as_u64().unwrap_or(3600).min(86400)}),
    )
}
fn join(a: &ureq::Agent, v: &Value) -> Res<Value> {
    let uuid = field(v, "uuid")?;
    let id = field(v, "serverId")?;
    let digits = id.strip_prefix('-').unwrap_or(id);
    if uuid.len() != 32
        || !uuid.bytes().all(|x| x.is_ascii_hexdigit())
        || !(1..=40).contains(&digits.len())
        || !digits.bytes().all(|x| x.is_ascii_hexdigit())
    {
        return Err("profile_mismatch");
    }
    match a
        .post(JOIN)
        .send_json(json!({"accessToken":field(v,"token")?,"selectedProfile":uuid,"serverId":id}))
    {
        Ok(r) if r.status() == 204 => Ok(json!({"status":"ok"})),
        Err(ureq::Error::Status(401, _)) => Err("reauth"),
        Err(ureq::Error::Status(403, _)) => Err("forbidden"),
        Err(ureq::Error::Status(429, _)) => Err("rate_limit"),
        _ => Err("unavailable"),
    }
}
fn run() -> Res<Value> {
    let v: Value =
        serde_json::from_reader(io::stdin().lock().take(32768)).map_err(|_| "unavailable")?;
    let a = ureq::AgentBuilder::new()
        .redirects(0)
        .timeout_connect(Duration::from_secs(5))
        .timeout(Duration::from_secs(12))
        .build();
    match field(&v, "action")? {
        "device" => authenticate(&a, None),
        "refresh" => authenticate(&a, Some(field(&v, "refresh")?)),
        "join" => join(&a, &v),
        _ => Err("unavailable"),
    }
}
fn main() {
    std::panic::set_hook(Box::new(|_| {}));
    let _ = emit(run().unwrap_or_else(|e| json!({"error":e})));
}
#[test]
fn polling() {
    let mut n = 5;
    assert_eq!(poll_error("authorization_pending", &mut n), Ok(()));
    assert_eq!(n, 5);
    assert_eq!(poll_error("slow_down", &mut n), Ok(()));
    assert_eq!(n, 10);
    assert_eq!(poll_error("access_denied", &mut n), Err("cancelled"));
    assert_eq!(poll_error("expired_token", &mut n), Err("expired"));
}
