import React, { useState } from "react";
import {
  Phone,
  Mail,
  MapPin,
  MessageCircle,
  ExternalLink,
  Send,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";

const CONTACT_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbyE_6gRPKlSAlQT0muF3HswYzUa64zlN6iwjN24UYYqQaM8EPJEqf3arLkwTQr0uVqm9g/exec";
const MAPS_DIRECTIONS_URL = "https://maps.app.goo.gl/dXMssZNfm2ckLDuS6";
const MAPS_EMBED_URL =
  "https://maps.google.com/maps?q=Village%20Hund,%20Swabi,%20KPK,%20Pakistan&t=&z=16&ie=UTF8&iwloc=&output=embed";

const OFFICE_ADDRESS = "Village Hund, District Swabi, Khyber Pakhtunkhwa, Pakistan";

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.47 0 .1 5.37.1 11.96c0 2.11.55 4.17 1.6 5.99L0 24l6.22-1.63a11.93 11.93 0 0 0 5.84 1.49h.01c6.59 0 11.96-5.37 11.96-11.96 0-3.2-1.25-6.2-3.51-8.42Zm-8.46 18.36h-.01a9.92 9.92 0 0 1-5.06-1.39l-.36-.21-3.69.97.99-3.6-.24-.37a9.92 9.92 0 0 1-1.52-5.28c0-5.48 4.46-9.94 9.95-9.94 2.66 0 5.15 1.03 7.03 2.91a9.89 9.89 0 0 1 2.91 7.03c0 5.48-4.46 9.94-9.94 9.94Zm5.45-7.44c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49 0 1.47 1.07 2.89 1.22 3.09.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
      <path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.43.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.43.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.72 3.72 0 0 1-1.38-.9 3.72 3.72 0 0 1-.9-1.38c-.16-.43-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.43-.16 1.06-.36 2.23-.41 1.27-.06 1.65-.07 4.85-.07ZM12 0C8.74 0 8.33.01 7.05.07 5.78.13 4.9.33 4.14.63a5.88 5.88 0 0 0-2.13 1.38A5.88 5.88 0 0 0 .63 4.14C.33 4.9.13 5.78.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.27.26 2.15.56 2.91.31.8.72 1.47 1.38 2.13a5.88 5.88 0 0 0 2.13 1.38c.76.3 1.64.5 2.91.56C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c1.27-.06 2.15-.26 2.91-.56a5.88 5.88 0 0 0 2.13-1.38 5.88 5.88 0 0 0 1.38-2.13c.3-.76.5-1.64.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.27-.26-2.15-.56-2.91a5.88 5.88 0 0 0-1.38-2.13A5.88 5.88 0 0 0 19.86.63C19.1.33 18.22.13 16.95.07 15.67.01 15.26 0 12 0Zm0 5.84A6.16 6.16 0 1 0 18.16 12 6.17 6.17 0 0 0 12 5.84Zm0 10.16A4 4 0 1 1 16 12a4 4 0 0 1-4 4Zm7.85-10.4a1.44 1.44 0 1 1-1.44-1.44 1.44 1.44 0 0 1 1.44 1.44Z" />
    </svg>
  );
}

function YouTubeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
      <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.2C0 8.08 0 12 0 12s0 3.92.5 5.8a3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14c.5-1.88.5-5.8.5-5.8s0-3.92-.5-5.8ZM9.55 15.57V8.43L15.82 12l-6.27 3.57Z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
      <path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07c0 6.02 4.39 11.01 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.69.24 2.69.24v2.97h-1.52c-1.49 0-1.95.93-1.95 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.08 24 18.09 24 12.07Z" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1Z" />
    </svg>
  );
}

export default function ContactSection() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // Honeypot spam trap

  const [submitting, setSubmitting] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [error, setError] = useState("");

  const validate = () => {
    if (!fullName.trim() || !phone.trim() || !email.trim() || !message.trim()) {
      return "Please fill in all required fields.";
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return "Please enter a valid email address.";
    }
    const digits = phone.replace(/[^\d]/g, "");
    if (digits.length < 10 || digits.length > 15) {
      return "Please enter a valid phone number (10 to 15 digits).";
    }
    return "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (website) return;

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(CONTACT_SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          subject: "Website Contact Message",
          message: message.trim(),
          website,
        }),
      });

      if (!res.ok) {
        throw new Error("Server returned an error.");
      }

      const data = await res.json();
      if (data.status === "success") {
        setShowSuccessModal(true);
        setFullName("");
        setPhone("");
        setEmail("");
        setMessage("");
      } else {
        setError(data.message || "Could not send your message. Please try again.");
      }
    } catch {
      setError(
        "Unable to send message right now. Please try again or contact us directly at dasteumeedofficial@gmail.com."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Success Popup Modal */}
      {showSuccessModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-success-title"
          onClick={() => setShowSuccessModal(false)}
        >
          <div
            className="relative w-full max-w-md rounded-3xl border border-emerald-200 bg-white p-7 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              aria-label="Close popup"
              className="absolute right-4 top-4 rounded-full p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 shadow-inner">
              <CheckCircle2 className="h-9 w-9" />
            </div>

            <h3 id="contact-success-title" className="text-xl font-bold text-gray-900">
              Message Sent Successfully!
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              Thank you for contacting Dast-e-Umeed Welfare! We have received your message and our
              team will contact you very soon.
            </p>

            <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3">
              <p className="text-base font-semibold leading-relaxed text-emerald-900" dir="rtl">
                دستِ امید ویلفیئر سے رابطہ کرنے کے لیے شکریہ!
                <br />
                ہم بہت جلد آپ سے رابطہ کریں گے۔
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              className="mt-6 w-full rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
            >
              OK / Close
            </button>
          </div>
        </div>
      )}

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-emerald-200/60 bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 p-6 sm:p-10 text-white shadow-lg">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-200">
            <Phone className="h-3.5 w-3.5" /> How Can We Help?
          </span>
          <h2 className="mt-3 text-2xl sm:text-4xl font-bold tracking-tight">Contact Us</h2>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-emerald-50/95">
            Have a question or need assistance? Reach out to Dast-e-Umeed Welfare and our team will be happy to help.
          </p>
        </div>
      </div>

      {/* Contact Info Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <a
          href="https://wa.me/923401820187"
          target="_blank"
          rel="noopener noreferrer"
          className="group rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#25D366] transition group-hover:bg-[#25D366] group-hover:text-white">
              <WhatsAppIcon />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-500">Phone / WhatsApp</h3>
              <p className="text-lg font-bold text-gray-900">03401820187</p>
            </div>
          </div>
          <p className="mt-3 text-xs font-medium text-emerald-700">
            Tap to chat on WhatsApp &rarr;
          </p>
        </a>

        <a
          href="mailto:dasteumeedofficial@gmail.com"
          className="group rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 transition group-hover:bg-amber-600 group-hover:text-white">
              <Mail className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-gray-500">Official Email</h3>
              <p className="truncate text-base font-bold text-gray-900">
                dasteumeedofficial@gmail.com
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs font-medium text-amber-700">Send us an email &rarr;</p>
        </a>

        <a
          href={MAPS_DIRECTIONS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition group-hover:bg-emerald-700 group-hover:text-white">
              <MapPin className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-500">Office Address</h3>
              <p className="text-sm font-bold leading-snug text-gray-900">{OFFICE_ADDRESS}</p>
            </div>
          </div>
          <p className="mt-3 text-xs font-medium text-emerald-700">Open in Google Maps &rarr;</p>
        </a>
      </div>

      {/* Form + Follow Us Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Contact Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 rounded-3xl border border-emerald-100 bg-white p-6 sm:p-8 shadow-sm"
        >
          <div className="border-b border-emerald-100 pb-3">
            <h3 className="text-xl font-bold text-gray-900">Send Us a Message</h3>
            <p className="mt-1 text-xs text-gray-500">
              All fields marked with <span className="text-red-600">*</span> are required.
            </p>
          </div>

          <div className="hidden" aria-hidden="true">
            <label>
              Website
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-800">
                Full Name <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-800">
                Phone Number <span className="text-red-600">*</span>
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03XX-XXXXXXX"
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-800">
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-800">
              Message <span className="text-red-600">*</span>
            </label>
            <textarea
              rows={5}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your message here..."
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting ? "Sending Message..." : "Submit Message"}
          </button>
        </form>

        {/* Social Media Follow Cards */}
        <div className="flex flex-col justify-between rounded-3xl border border-emerald-100 bg-white p-6 sm:p-8 shadow-sm">
          <div>
            <div className="border-b border-emerald-100 pb-3">
              <h3 className="text-xl font-bold text-gray-900">Follow Us on Social Media</h3>
              <p className="mt-1 text-xs text-gray-500">
                Stay updated with our latest ration drives, reports, and welfare activities.
              </p>
            </div>

            <div className="mt-5 space-y-3">
              {/* WhatsApp Channel */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 transition hover:border-emerald-300">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#25D366] text-white shadow-sm">
                    <WhatsAppIcon />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-gray-900 truncate">WhatsApp Channel</h4>
                    <p className="text-xs text-gray-600 truncate">Dast-e-Umeed Official Updates</p>
                  </div>
                </div>
                <a
                  href="https://whatsapp.com/channel/0029Vb9GXX50AgW47WRWBb0p"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1ebe5a]"
                >
                  Follow
                </a>
              </div>

              {/* Instagram */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-pink-100 bg-pink-50/40 p-4 transition hover:border-pink-300">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow-sm">
                    <InstagramIcon />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-gray-900 truncate">Instagram</h4>
                    <p className="text-xs text-gray-600 truncate">@dasteumeedofficial</p>
                  </div>
                </div>
                <a
                  href="https://www.instagram.com/dasteumeedofficial"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-xl bg-pink-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-pink-700"
                >
                  Follow
                </a>
              </div>

              {/* YouTube */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-100 bg-red-50/40 p-4 transition hover:border-red-300">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF0000] text-white shadow-sm">
                    <YouTubeIcon />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-gray-900 truncate">YouTube</h4>
                    <p className="text-xs text-gray-600 truncate">@DastEUmeedOfficial</p>
                  </div>
                </div>
                <a
                  href="https://www.youtube.com/@DastEUmeedOfficial"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-xl bg-[#FF0000] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700"
                >
                  Subscribe
                </a>
              </div>

              {/* Facebook */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/40 p-4 transition hover:border-blue-300">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1877F2] text-white shadow-sm">
                    <FacebookIcon />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-gray-900 truncate">Facebook</h4>
                    <p className="text-xs text-gray-600 truncate">@dasteumeedofficial</p>
                  </div>
                </div>
                <a
                  href="https://www.facebook.com/dasteumeedofficial/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-xl bg-[#1877F2] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
                >
                  Follow
                </a>
              </div>

              {/* TikTok */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-gray-50/70 p-4 transition hover:border-gray-400">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gray-900 text-white shadow-sm">
                    <TikTokIcon />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-gray-900 truncate">TikTok</h4>
                    <p className="text-xs text-gray-600 truncate">@dasteumeedofficial</p>
                  </div>
                </div>
                <a
                  href="https://www.tiktok.com/@dasteumeedofficial"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-black"
                >
                  Follow
                </a>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-gray-100 pt-4">
            <a
              href="tel:+923401820187"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-700 hover:text-white"
            >
              <Phone className="h-4 w-4" /> Call Now
            </a>
          </div>
        </div>
      </div>

      {/* Full-Width Office Location & Zoomed Google Map */}
      <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-emerald-100 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-xl font-bold text-gray-900">Office Location</h3>
            <p className="mt-1 text-sm text-gray-600">{OFFICE_ADDRESS}</p>
          </div>
          <a
            href={MAPS_DIRECTIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-600"
          >
            <ExternalLink className="h-4 w-4" />
            Get Directions
          </a>
        </div>
        <div className="relative h-[400px] w-full bg-gray-100">
          <iframe
            src={MAPS_EMBED_URL}
            title="Dast-e-Umeed Welfare Office Location"
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
      </div>
    </div>
  );
}