//! WebAssembly barcode encoder + PNG renderer.
//!
//! The host writes UTF-8 text into the buffer returned by `input(len)`, calls
//! `render(symbology, scale, quiet)` and reads the PNG (or error message) from
//! `output()`. No wasm-bindgen glue is needed.

use bwipp::{render_png, Options, Symbology};
use std::cell::RefCell;

thread_local! {
    static INPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    static OUTPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

#[no_mangle]
pub extern "C" fn input(len: usize) -> *mut u8 {
    INPUT.with(|b| {
        let mut b = b.borrow_mut();
        b.clear();
        b.resize(len, 0);
        b.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn output() -> *const u8 {
    OUTPUT.with(|b| b.borrow().as_ptr())
}

fn symbology(id: u32) -> Option<(Symbology, Vec<(&'static str, &'static str)>)> {
    Some(match id {
        0 => (Symbology::AztecCode, vec![]),
        1 => (Symbology::QrCode, vec![("eclevel", "M")]),
        2 => (Symbology::DotCode, vec![]),
        3 => (Symbology::HanXinCode, vec![]),
        _ => return None,
    })
}

/// Returns the PNG length, or the negated length of an error message.
#[no_mangle]
pub extern "C" fn render(id: u32, scale: u32, quiet: u32) -> i32 {
    let result = INPUT.with(|b| {
        let text = String::from_utf8(b.borrow().clone()).map_err(|e| e.to_string())?;
        let (sym, extras) = symbology(id).ok_or("unknown symbology")?;
        let mut opts = Options::default();
        opts.scale = scale;
        opts.quiet_zone = quiet;
        for (k, v) in extras {
            opts = opts.with(k, v);
        }
        render_png(sym, &text, &opts).map_err(|e| e.to_string())
    });
    let (bytes, code) = match result {
        Ok(png) => {
            let n = png.len() as i32;
            (png, n)
        }
        Err(msg) => {
            let n = -(msg.len() as i32).max(1);
            (msg.into_bytes(), n)
        }
    };
    OUTPUT.with(|o| *o.borrow_mut() = bytes);
    code
}
