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
  Instagram,
  Youtube,
  Facebook,
} from "lucide-react";

const CONTACT_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbyE_6gRPKlSAlQT0muF3HswYzUa64zlN6iwjN24UYYqQaM8EPJEqf3arLkwTQr0uVqm9g/exec";
const MAPS_DIRECTIONS_URL = "https://maps.app.goo.gl/dXMssZNfm2ckLDuS6";
const MAPS_EMBED_URL =
  "https://maps.google.com/maps?q=Village%20Hund,%20Swabi,%20KPK,%20Pakistan&t=&z=16&ie=UTF8&iwloc=&output=embed";

export default function ContactSection() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // Honeypot spam trap

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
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
    setSubmitted(false);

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
        setSubmitted(true);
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
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-emerald-200/60 bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 p-6 sm:p-10 text-white shadow-lg">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-200">
            <Phone className="h-3.5 w-3.5" /> How Can We Help?
          </span>
          <h2 className="mt-3 text-2xl sm:text-4xl font-bold tracking-tight">Contact Us</h2>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-emerald-50/95">
            Have a question, need assistance, or want to learn more about our welfare initiatives?
            We would love to hear from you. Contact Dast-e-Umeed Welfare Association and our team
            will be happy to assist you.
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
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition group-hover:bg-emerald-700 group-hover:text-white">
              <MessageCircle className="h-6 w-6" />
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
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700 transition group-hover:bg-amber-600 group-hover:text-white">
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
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition group-hover:bg-emerald-700 group-hover:text-white">
              <MapPin className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-500">Office Address</h3>
              <p className="text-base font-bold text-gray-900">
                Village Hund, Swabi, KPK, Pakistan
              </p>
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

          {submitted && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Thank you! Your message has been sent successfully. Our team will get back to you
                shortly.
              </span>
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
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                    <MessageCircle className="h-5 w-5" />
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
                  className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  Follow
                </a>
              </div>

              {/* Instagram */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-pink-100 bg-pink-50/40 p-4 transition hover:border-pink-300">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-white shadow-sm">
                    <Instagram className="h-5 w-5" />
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
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
                    <Youtube className="h-5 w-5" />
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
                  className="shrink-0 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700"
                >
                  Subscribe
                </a>
              </div>

              {/* Facebook */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/40 p-4 transition hover:border-blue-300">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                    <Facebook className="h-5 w-5" />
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
                  className="shrink-0 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
                >
                  Follow
                </a>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-gray-100 pt-4">
            <a
              href="tel:+923401820187"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-700 hover:text-white"
            >
              <Phone className="h-3.5 w-3.5" /> Call Now
            </a>
            <a
              href="mailto:dasteumeedofficial@gmail.com"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50/50 px-3 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-600 hover:text-white"
            >
              <Mail className="h-3.5 w-3.5" /> Email Us
            </a>
          </div>
        </div>
      </div>

      {/* Full-Width Office Location & Zoomed Google Map */}
      <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-emerald-100 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-xl font-bold text-gray-900">Office Location</h3>
            <p className="mt-1 text-sm text-gray-600">Village Hund, Swabi, KPK, Pakistan</p>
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