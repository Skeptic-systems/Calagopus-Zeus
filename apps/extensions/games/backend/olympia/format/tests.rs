use super::*;

fn path(parts: &[&str]) -> Vec<String> {
    parts.iter().map(|part| part.to_string()).collect()
}

fn text(format: Format, file: &str, at: &[&str]) -> Option<String> {
    match read(format, file, &path(at))? {
        Value::Text(text) => Some(text),
        other => panic!("not a text: {other:?}"),
    }
}

fn set(format: Format, file: &str, at: &[&str], value: Value) -> String {
    write(format, file, &path(at), &value, Style::default()).unwrap()
}

fn plain(value: &str) -> Value {
    Value::Plain(value.into())
}

fn words(value: &str) -> Value {
    Value::Text(value.into())
}

#[test]
fn properties_keep_comments_and_escape() {
    let file = "#Minecraft server properties\r\nmotd=\\u00A7bHi\\: there\r\nmax-players=20\r\n";
    assert_eq!(
        text(Format::Properties, file, &["motd"]).unwrap(),
        "§bHi: there"
    );
    let changed = set(Format::Properties, file, &["motd"], words("§aÄ\nzwei 😀"));
    assert_eq!(
        changed,
        "#Minecraft server properties\r\nmotd=\\u00A7a\\u00C4\\nzwei \\uD83D\\uDE00\r\nmax-players=20\r\n"
    );
    let added = set(Format::Properties, file, &["pvp"], plain("false"));
    assert!(added.ends_with("max-players=20\r\npvp=false\r\n"));
}

#[test]
fn key_value_follows_the_file() {
    let file = "display name = My server\nseed =\n";
    assert_eq!(
        set(Format::KeyValue, file, &["seed"], words("abc")),
        "display name = My server\nseed =abc\n"
    );
    assert_eq!(
        set(Format::KeyValue, file, &["password"], words("x")),
        "display name = My server\nseed =\npassword = x\n"
    );
    let sii = "SiiNunit\n{\n lobby_name: \"Old\"\n max_players: 8\n}\n";
    assert!(
        set(Format::KeyValue, sii, &["lobby_name"], words("New")).contains("lobby_name: \"New\"")
    );
}

#[test]
fn ini_sections() {
    let file = "[ServerSettings]\nServerPassword=\nXPMultiplier=1.0 ; faster\n\n[/Script/Engine.GameSession]\nMaxPlayers=70";
    assert_eq!(
        text(Format::Ini, file, &["serversettings", "xpmultiplier"]).unwrap(),
        "1.0"
    );
    let changed = set(
        Format::Ini,
        file,
        &["ServerSettings", "XPMultiplier"],
        plain("2"),
    );
    assert!(changed.contains("XPMultiplier=2 ; faster"));
    let changed = set(Format::Ini, file, &["ServerSettings", "New"], plain("1"));
    assert!(changed.contains("; faster\nNew=1\n\n[/Script"));
    let changed = set(
        Format::Ini,
        file,
        &["/Script/Engine.GameSession", "Other"],
        plain("1"),
    );
    assert!(changed.ends_with("MaxPlayers=70\nOther=1\n"));
    let changed = set(Format::Ini, file, &["Fresh", "Key"], plain("1"));
    assert!(changed.ends_with("MaxPlayers=70\n\n[Fresh]\nKey=1\n"));
    assert_eq!(text(Format::Ini, file, &["MaxPlayers"]).unwrap(), "70");
    assert_eq!(
        write(
            Format::Ini,
            file,
            &path(&["Nowhere"]),
            &plain("1"),
            Style::default()
        ),
        Err(WriteError::NoPlace)
    );
}

#[test]
fn toml_types() {
    let file = "# Config\nbind = \"0.0.0.0:25565\" # here\nshow-max-players = 500\n\n[advanced]\ncompression-threshold = 256\n";
    assert_eq!(
        text(Format::Toml, file, &["bind"]).unwrap(),
        "0.0.0.0:25565"
    );
    assert!(
        set(Format::Toml, file, &["show-max-players"], plain("10"))
            .contains("show-max-players = 10\n")
    );
    assert!(
        set(Format::Toml, file, &["bind"], words("a \"b\""))
            .contains("bind = \"a \\\"b\\\"\" # here")
    );
    assert!(set(Format::Toml, file, &["motd"], words("hi")).starts_with(
        "# Config\nbind = \"0.0.0.0:25565\" # here\nshow-max-players = 500\nmotd = \"hi\"\n\n[adv"
    ));
    assert!(set(Format::Toml, file, &["advanced", "x"], plain("1")).ends_with("= 256\nx = 1\n"));
}

#[test]
fn cvars() {
    let file = "// Server\nhostname \"Old\" // name\nsv_lan 0\nsets tags \"a, b\"\nsv_password\n";
    assert_eq!(text(Format::Cvar, file, &["HOSTNAME"]).unwrap(), "Old");
    assert_eq!(text(Format::Cvar, file, &["tags"]).unwrap(), "a, b");
    assert!(
        set(Format::Cvar, file, &["hostname"], words("New one"))
            .contains("hostname \"New one\" // name")
    );
    assert!(
        set(Format::Cvar, file, &["sv_password"], words("geheim"))
            .contains("sv_password \"geheim\"\n")
    );
    assert!(set(Format::Cvar, file, &["mp_x"], plain("1")).ends_with("mp_x 1\n"));
    let sets = Style {
        prefix: "sets",
        quote: None,
    };
    let changed = write(
        Format::Cvar,
        file,
        &path(&["locale"]),
        &words("de-DE"),
        sets,
    )
    .unwrap();
    assert!(changed.ends_with("sets locale \"de-DE\"\n"));
    let bare = Style {
        prefix: "",
        quote: Some(false),
    };
    let changed = write(
        Format::Cvar,
        "hostname My Server\n",
        &path(&["hostname"]),
        &words("Your Server"),
        bare,
    );
    assert_eq!(changed.unwrap(), "hostname Your Server\n");
    // Would end the text and start a command.
    assert_eq!(
        write(
            Format::Cvar,
            file,
            &path(&["hostname"]),
            &words("a\"; quit"),
            Style::default()
        ),
        Err(WriteError::NotAllowed)
    );
    assert_eq!(
        write(
            Format::Cvar,
            file,
            &path(&["hostname"]),
            &words("a\nquit"),
            Style::default()
        ),
        Err(WriteError::NotAllowed)
    );
}

#[test]
fn json() {
    let file = "{\n  \"name\": \"Old\",\n  \"slotCount\": 16, // players\n  \"gameSettings\": {\n    \"enableDurability\": true\n  },\n  \"userGroups\": [ { \"name\": \"Admin\", \"password\": \"x\" } ],\n  \"tags\": [\"a\", \"b\"]\n}\n";
    assert_eq!(
        text(Format::Json, file, &["userGroups", "0", "password"]).unwrap(),
        "x"
    );
    let changed = set(Format::Json, file, &["name"], words("Say \"hi\" \\o/"));
    assert!(changed.contains(r#""name": "Say \"hi\" \\o/","#));
    assert!(
        set(Format::Json, file, &["slotCount"], plain("8"))
            .contains("\"slotCount\": 8, // players")
    );
    let changed = set(
        Format::Json,
        file,
        &["gameSettings", "tombstoneMode"],
        words("AddBackpackMaterials"),
    );
    assert!(changed.contains(
        "\"enableDurability\": true,\n    \"tombstoneMode\": \"AddBackpackMaterials\"\n  },"
    ));
    let changed = set(Format::Json, file, &["voiceChatMode"], words("Global"));
    assert!(changed.ends_with("\"tags\": [\"a\", \"b\"],\n  \"voiceChatMode\": \"Global\"\n}\n"));
    assert_eq!(
        read(Format::Json, file, &path(&["tags"])),
        Some(Value::List(vec!["a".into(), "b".into()]))
    );
    let changed = set(
        Format::Json,
        file,
        &["tags"],
        Value::List(vec!["c\"".into()]),
    );
    assert!(changed.contains(r#""tags": ["c\""]"#));
    assert_eq!(
        set(Format::Json, "{}", &["a", "b"], plain("1")),
        "{\n\t\"a\": { \"b\": 1 }\n}"
    );
    assert_eq!(read(Format::Json, file, &path(&["gameSettings"])), None);
    assert!(
        write(
            Format::Json,
            "",
            &path(&["a"]),
            &plain("1"),
            Style::default()
        )
        .is_err()
    );
}

#[test]
fn lua_tables() {
    let file = "SandboxVars = {\n    VERSION = 5,\n    -- 1=Insane 2=High\n    Zombies = 4,\n    ZombieLore = {\n        -- Default=Fast Shamblers\n        Speed = 2,\n    },\n}\n";
    assert_eq!(
        text(Format::Lua, file, &["SandboxVars", "ZombieLore", "Speed"]).unwrap(),
        "2"
    );
    assert!(
        set(Format::Lua, file, &["SandboxVars", "Zombies"], plain("1"))
            .contains("Zombies = 1,\n    ZombieLore")
    );
    let changed = set(
        Format::Lua,
        file,
        &["SandboxVars", "ZombieLore", "Strength"],
        plain("3"),
    );
    assert!(changed.contains("Speed = 2,\n        Strength = 3,\n    },"));
}

#[test]
fn code() {
    let file = "hostname = \"My \"\"best\"\" server\";  // Server name\npassword = \"\";\nmaxPlayers = 60;\nmotd[] = {\"One\", \"Two\"};\nclass Missions\n{\n\tclass DayZ\n\t{\n\t\ttemplate = \"dayzOffline.chernarusplus\"; // map\n\t};\n};\n";
    assert_eq!(
        text(Format::Code, file, &["hostname"]).unwrap(),
        "My \"best\" server"
    );
    assert_eq!(
        text(Format::Code, file, &["Missions", "DayZ", "template"]).unwrap(),
        "dayzOffline.chernarusplus"
    );
    assert!(set(Format::Code, file, &["maxPlayers"], plain("10")).contains("maxPlayers = 10;\n"));
    assert!(
        set(Format::Code, file, &["motd"], Value::List(vec!["x".into()]))
            .contains("motd[] = {\"x\"};")
    );
    assert!(
        set(Format::Code, file, &["disableVoN"], plain("1")).ends_with("};\ndisableVoN = 1;\n")
    );
    let changed = set(
        Format::Code,
        file,
        &["Missions", "DayZ", "other"],
        plain("1"),
    );
    assert!(changed.contains("// map\n\t\tother = 1;\n\t};"));
}

#[test]
fn palworld() {
    let file = "[/Script/Pal.PalGameWorldSettings]\nOptionSettings=(Difficulty=None,DayTimeSpeedRate=1.000000,ServerName=\"A, (b)\",bIsPvP=False,CrossplayPlatforms=(Steam,Xbox))\n";
    assert_eq!(
        text(Format::Palworld, file, &["ServerName"]).unwrap(),
        "A, (b)"
    );
    assert_eq!(
        text(Format::Palworld, file, &["Difficulty"]).unwrap(),
        "None"
    );
    let changed = set(Format::Palworld, file, &["DayTimeSpeedRate"], plain("2"));
    assert_eq!(changed, file.replace("1.000000", "2"));
    let changed = set(Format::Palworld, file, &["ExpRate"], plain("3"));
    assert!(changed.contains("Xbox),ExpRate=3)"));
    let fresh = set(Format::Palworld, "", &["ServerName"], words("Neu"));
    assert_eq!(
        fresh,
        "[/Script/Pal.PalGameWorldSettings]\nOptionSettings=(ServerName=\"Neu\")\n"
    );
}

#[test]
fn yaml() {
    let file = "# Spigot\nsettings:\n  bungeecord: false # proxy\n  restart-script: ./start.sh\nmessages:\n  whitelist: 'You''re not'\nlisteners:\n- query_port: 25577\n  motd: '&1Another'\n  max_players: 1\n- motd: two\nnote: |\n  settings: x\nworld-settings:\n  default:\n    view-distance: default\n";
    assert_eq!(
        text(Format::Yaml, file, &["messages", "whitelist"]).unwrap(),
        "You're not"
    );
    assert_eq!(
        text(Format::Yaml, file, &["listeners", "0", "max_players"]).unwrap(),
        "1"
    );
    assert_eq!(
        text(Format::Yaml, file, &["listeners", "1", "motd"]).unwrap(),
        "two"
    );
    assert!(
        set(
            Format::Yaml,
            file,
            &["settings", "bungeecord"],
            plain("true")
        )
        .contains("bungeecord: true # proxy")
    );
    assert!(
        set(
            Format::Yaml,
            file,
            &["listeners", "0", "motd"],
            words("it's: me")
        )
        .contains("motd: 'it''s: me'")
    );
    assert!(
        set(
            Format::Yaml,
            file,
            &["world-settings", "default", "view-distance"],
            plain("8")
        )
        .contains("view-distance: 8\n")
    );
    let changed = set(
        Format::Yaml,
        file,
        &["world-settings", "default", "mob-spawn-range"],
        plain("6"),
    );
    assert!(changed.contains("  default:\n    mob-spawn-range: 6\n    view-distance"));
    let changed = set(Format::Yaml, file, &["a", "b"], words("true"));
    assert!(changed.ends_with("a:\n  b: 'true'\n"));
    assert_eq!(read(Format::Yaml, file, &path(&["settings"])), None);
}

#[test]
fn xml() {
    let file = "<?xml version=\"1.0\"?>\n<ServerSettings>\n\t<!-- <property name=\"ServerName\" value=\"no\"/> -->\n\t<property name=\"ServerName\"\tvalue=\"My &amp; Host\"/>\t<!-- name -->\n\t<property name=\"ServerPort\" value=\"26900\"/>\n</ServerSettings>\n";
    let name = ["ServerSettings", "property[name=ServerName]", "@value"];
    assert_eq!(text(Format::Xml, file, &name).unwrap(), "My & Host");
    assert!(
        set(Format::Xml, file, &name, words("<A> \"b\""))
            .contains("value=\"&lt;A&gt; &quot;b&quot;\"/>\t<!-- name")
    );
    let changed = set(
        Format::Xml,
        file,
        &["ServerSettings", "property[name=X]", "@value"],
        plain("1"),
    );
    assert!(
        changed.ends_with("26900\"/>\n\t<property name=\"X\" value=\"1\" />\n</ServerSettings>\n")
    );

    let file = "<MyConfigDedicated>\n  <SessionSettings>\n    <MaxPlayers>4</MaxPlayers>\n    <Empty />\n  </SessionSettings>\n  <ServerName />\n  <MaxPlayers>9</MaxPlayers>\n</MyConfigDedicated>";
    assert_eq!(
        text(
            Format::Xml,
            file,
            &["MyConfigDedicated", "SessionSettings", "MaxPlayers"]
        )
        .unwrap(),
        "4"
    );
    assert_eq!(
        text(Format::Xml, file, &["MyConfigDedicated", "MaxPlayers"]).unwrap(),
        "9"
    );
    assert!(
        set(
            Format::Xml,
            file,
            &["MyConfigDedicated", "ServerName"],
            words("x")
        )
        .contains("<ServerName>x</ServerName>")
    );
    assert!(
        set(
            Format::Xml,
            file,
            &["MyConfigDedicated", "SessionSettings", "New"],
            plain("1")
        )
        .contains("    <Empty />\n    <New>1</New>\n  </SessionSettings>")
    );
    assert_eq!(
        read(
            Format::Xml,
            file,
            &path(&["MyConfigDedicated", "SessionSettings"])
        ),
        None
    );
}

#[test]
fn encodings_come_back() {
    for bytes in [
        b"a=\xc3\xa4".to_vec(),
        b"\xef\xbb\xbfa=1".to_vec(),
        b"\xff\xfea\0=\0\xe4\0".to_vec(),
        b"\xfe\xff\0a\0=".to_vec(),
        b"a=\xe4".to_vec(),
    ] {
        let (text, encoding) = encoding::decode(&bytes);
        assert!(text.starts_with("a="));
        assert_eq!(encoding::encode(&text, encoding).unwrap(), bytes);
    }
    assert_eq!(encoding::encode("€", encoding::Encoding::Latin1), None);
}

/// Whatever is in a file, nothing may panic or loop.
#[test]
fn broken_files() {
    let formats = [
        Format::Properties,
        Format::KeyValue,
        Format::Ini,
        Format::Toml,
        Format::Cvar,
        Format::Json,
        Format::Lua,
        Format::Code,
        Format::Palworld,
        Format::Yaml,
        Format::Xml,
    ];
    let pieces = [
        "",
        "{",
        "}",
        "[",
        "]",
        "(",
        "\"",
        "'",
        "\\",
        "=",
        ":",
        ",",
        ";",
        "a",
        "- ",
        "ä",
        "\n",
        "<",
        ">",
        "/>",
        "<a",
        "<!--",
        "--[[",
        "/*",
        "#",
        "a = {",
        "\"a\": \"",
        "OptionSettings=(",
        "[/Script/Pal.PalGameWorldSettings]\nOptionSettings=(a=",
        "a:\n  b:",
        "set a",
        "\u{1f600}",
    ];
    assert_eq!(
        read(Format::Json, &"[".repeat(100_000), &path(&["a"])),
        None
    );
    for format in formats {
        for a in pieces {
            for b in pieces {
                for c in pieces.into_iter().step_by(4) {
                    let file = format!("{a}{b}{c}");
                    for at in [&["a"][..], &["a", "0", "@x"]] {
                        let _ = read(format, &file, &path(at));
                        let _ = write(format, &file, &path(at), &words("ü x"), Style::default());
                        let _ = write(format, &file, &path(at), &plain("1"), Style::default());
                    }
                }
            }
        }
    }
}
