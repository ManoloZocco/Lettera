//! Printing the webview.
//!
//! On macOS the page is not handed to the print panel directly. WebKit counts
//! the pages before the panel applies the selected printer's settings, and
//! when the panel lays the page out again with a different scale the last
//! pages are lost. So the page is first printed, without a panel, to a
//! temporary PDF (pages fixed once and for all), and the print panel then
//! prints that PDF, like Preview does. "Save as PDF" in the panel saves the
//! same pages.
//!
//! WebKit also misplaces the text of a page with `@page` margins when it
//! prints without the panel (it starts about an inch too low and the pages
//! hold less). So the page arrives without margins and the first step prints
//! on paper the size of the text area; the second step centers each page
//! within the page margins, which puts them back.
//!
//! Elsewhere the webview's own print dialog is used.

/// Opens the print dialog for the page in `window`. `title` names the print
/// job, and the file "Save as PDF" suggests. `margin_pt` is the page margin
/// on macOS, where the page itself has none (see the module docs).
#[tauri::command]
pub fn print_page(window: tauri::WebviewWindow, title: String, margin_pt: f64) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        window
            .with_webview(move |webview| macos::print(webview, title, margin_pt))
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (title, margin_pt);
        window.print().map_err(|e| e.to_string())
    }
}

#[cfg(target_os = "macos")]
mod macos {
    use std::cell::{Cell, RefCell};
    use std::ffi::{c_void, CString};
    use std::path::{Path, PathBuf};
    use std::sync::atomic::{AtomicBool, Ordering};

    use objc2::encode::{Encode, Encoding};
    use objc2::rc::Retained;
    use objc2::runtime::{AnyObject, Bool, NSObject, Sel};
    use objc2::{class, define_class, msg_send, sel, AllocAnyThread, DefinedClass, MainThreadMarker};

    // PDFDocument lives in PDFKit, which nothing else links.
    #[link(name = "PDFKit", kind = "framework")]
    extern "C" {}

    /// `kPDFPrintPageScaleNone`: pages print at their own size.
    const PDF_PRINT_SCALE_NONE: isize = 0;

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Size {
        width: f64,
        height: f64,
    }

    unsafe impl Encode for Size {
        const ENCODING: Encoding = Encoding::Struct("CGSize", &[f64::ENCODING, f64::ENCODING]);
    }

    type Done = Box<dyn FnOnce(bool)>;

    pub struct DelegateIvars {
        /// Only touched on the main thread, in `finish`.
        done: Cell<Option<Done>>,
        success: AtomicBool,
    }

    define_class!(
        // Receives the end of a print operation run modally for a window.
        // AppKit reports it from the thread that ran the operation, which is
        // not always the main one: the rest runs on the main thread, where
        // windows (the print panel) can be opened.
        #[unsafe(super(NSObject))]
        #[name = "LetteraPrintDelegate"]
        #[ivars = DelegateIvars]
        pub struct PrintDelegate;

        impl PrintDelegate {
            #[unsafe(method(printOperationDidRun:success:contextInfo:))]
            fn did_run(&self, _operation: *mut AnyObject, success: Bool, _context: *mut c_void) {
                self.ivars().success.store(success.as_bool(), Ordering::SeqCst);
                let finish: Sel = sel!(finish);
                unsafe {
                    let _: () = msg_send![
                        self,
                        performSelectorOnMainThread: finish,
                        withObject: std::ptr::null_mut::<AnyObject>(),
                        waitUntilDone: false
                    ];
                }
            }

            #[unsafe(method(finish))]
            fn finish(&self) {
                if let Some(done) = self.ivars().done.take() {
                    done(self.ivars().success.load(Ordering::SeqCst));
                }
            }
        }
    );

    impl PrintDelegate {
        fn new(done: impl FnOnce(bool) + 'static) -> Retained<Self> {
            let this = Self::alloc().set_ivars(DelegateIvars {
                done: Cell::new(Some(Box::new(done))),
                success: AtomicBool::new(false),
            });
            unsafe { msg_send![super(this), init] }
        }
    }

    thread_local! {
        // A print operation does not retain its delegate.
        static DELEGATES: RefCell<Vec<Retained<PrintDelegate>>> = const { RefCell::new(Vec::new()) };
    }

    fn ns_string(s: &str) -> *mut AnyObject {
        let c = CString::new(s.replace('\0', "")).unwrap_or_default();
        unsafe { msg_send![class!(NSString), stringWithUTF8String: c.as_ptr()] }
    }

    fn file_url(path: &Path) -> *mut AnyObject {
        let path = ns_string(&path.to_string_lossy());
        unsafe { msg_send![class!(NSURL), fileURLWithPath: path] }
    }

    /// Runs `operation` as a sheet on `window` and calls `done`, on the main
    /// thread, when it ends.
    unsafe fn run_modal(
        _on_main_thread: MainThreadMarker,
        operation: *mut AnyObject,
        window: *mut AnyObject,
        done: impl FnOnce(bool) + 'static,
    ) {
        let delegate = PrintDelegate::new(done);
        let selector: Sel = sel!(printOperationDidRun:success:contextInfo:);
        let _: () = msg_send![
            operation,
            runOperationModalForWindow: window,
            delegate: &*delegate,
            didRunSelector: selector,
            contextInfo: std::ptr::null_mut::<c_void>()
        ];
        DELEGATES.with(|list| list.borrow_mut().push(delegate));
    }

    pub fn print(webview: tauri::webview::PlatformWebview, title: String, margin_pt: f64) {
        let Some(mtm) = MainThreadMarker::new() else { return };
        DELEGATES.with(|list| list.borrow_mut().clear());

        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or_default();
        let pdf = std::env::temp_dir().join(format!("lettera-print-{stamp}.pdf"));

        unsafe {
            let web: *mut AnyObject = webview.inner().cast();
            let window: *mut AnyObject = webview.ns_window().cast();

            // 1. The page, laid out by WebKit, into a PDF.
            let shared: *mut AnyObject = msg_send![class!(NSPrintInfo), sharedPrintInfo];
            let info: *mut AnyObject = msg_send![shared, copy];
            let _: () = msg_send![info, setTopMargin: 0.0f64];
            let _: () = msg_send![info, setRightMargin: 0.0f64];
            let _: () = msg_send![info, setBottomMargin: 0.0f64];
            let _: () = msg_send![info, setLeftMargin: 0.0f64];
            // Paper the size of the text area: the user's paper less the margins.
            let paper: Size = msg_send![info, paperSize];
            let mut margin = margin_pt.max(0.0);
            if paper.width - 2.0 * margin < 72.0 || paper.height - 2.0 * margin < 72.0 {
                margin = 0.0;
            }
            if margin > 0.0 {
                let text_area = Size {
                    width: paper.width - 2.0 * margin,
                    height: paper.height - 2.0 * margin,
                };
                let _: () = msg_send![info, setPaperSize: text_area];
            }
            let _: () = msg_send![info, setJobDisposition: ns_string("NSPrintSaveJob")];
            let settings: *mut AnyObject = msg_send![info, dictionary];
            let _: () = msg_send![settings, setObject: file_url(&pdf), forKey: ns_string("NSJobSavingURL")];

            let to_file: *mut AnyObject = msg_send![web, printOperationWithPrintInfo: info];
            let _: () = msg_send![info, release];
            let _: () = msg_send![to_file, setShowsPrintPanel: false];
            let _: () = msg_send![to_file, setShowsProgressPanel: false];

            run_modal(mtm, to_file, window, move |success| {
                if success {
                    print_pdf(mtm, pdf, window, &title, margin);
                } else {
                    let _ = std::fs::remove_file(&pdf);
                }
            });
        }
    }

    /// 2. The print panel, on the PDF.
    fn print_pdf(mtm: MainThreadMarker, pdf: PathBuf, window: *mut AnyObject, title: &str, margin_pt: f64) {
        unsafe {
            let document: *mut AnyObject = msg_send![class!(PDFDocument), alloc];
            let document: *mut AnyObject = msg_send![document, initWithURL: file_url(&pdf)];
            if document.is_null() {
                let _ = std::fs::remove_file(&pdf);
                return;
            }
            let shared: *mut AnyObject = msg_send![class!(NSPrintInfo), sharedPrintInfo];
            let info: *mut AnyObject = msg_send![shared, copy];
            // Each page is the text area: centered within the page margins it
            // lands where the margins say, whatever the printer cannot reach.
            let _: () = msg_send![info, setTopMargin: margin_pt];
            let _: () = msg_send![info, setRightMargin: margin_pt];
            let _: () = msg_send![info, setBottomMargin: margin_pt];
            let _: () = msg_send![info, setLeftMargin: margin_pt];
            let _: () = msg_send![info, setHorizontallyCentered: true];
            let _: () = msg_send![info, setVerticallyCentered: true];
            // Debug builds can skip the panel and save the output to a file,
            // so printing can be checked without anyone at the keyboard.
            #[cfg(debug_assertions)]
            let to_file = std::env::var("LETTERA_PRINT_TO_FILE").ok().map(PathBuf::from);
            #[cfg(not(debug_assertions))]
            let to_file: Option<PathBuf> = None;
            if let Some(target) = &to_file {
                let _: () = msg_send![info, setJobDisposition: ns_string("NSPrintSaveJob")];
                let settings: *mut AnyObject = msg_send![info, dictionary];
                let _: () = msg_send![settings, setObject: file_url(target), forKey: ns_string("NSJobSavingURL")];
            }
            let operation: *mut AnyObject = msg_send![
                document,
                printOperationForPrintInfo: info,
                scalingMode: PDF_PRINT_SCALE_NONE,
                autoRotate: true
            ];
            let _: () = msg_send![info, release];
            if operation.is_null() {
                let _: () = msg_send![document, release];
                let _ = std::fs::remove_file(&pdf);
                return;
            }
            let _: () = msg_send![operation, setJobTitle: ns_string(title)];
            let _: () = msg_send![operation, setShowsPrintPanel: to_file.is_none()];
            let _: () = msg_send![operation, setShowsProgressPanel: to_file.is_none()];

            let document = document as usize;
            run_modal(mtm, operation, window, move |_| {
                let document = document as *mut AnyObject;
                let _: () = msg_send![document, release];
                let _ = std::fs::remove_file(&pdf);
            });
        }
    }
}
