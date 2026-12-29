import React, { useState } from "react";

const SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbzovzJuVQmePvyNcHUwP0WGhOVj8Zp3j-Apuc5SuoCAVj0Kcn247w0LontQ8lIu9p3q/exec";

const SUPPORT_OPTIONS = [
  "Ration Distribution / راشن کی تقسیم",
  "Financial Support / مالی تعاون",
  "Suggestions & Guidance / مشورے اور رہنمائی",
  "Social Media Promotion / سوشل میڈیا پر تشہیر",
  "Donor Connections / ڈونرز سے رابطہ",
  "Organizational Activities / تنظیمی سرگرمیاں",
  "Other / دیگر",
];

const AVAILABILITY_OPTIONS = [
  "Weekly / ہفتہ وار",
  "Monthly / ماہانہ",
  "Occasionally / کبھی کبھار",
  "Whenever Needed / ضرورت کے وقت",
];

export default function MembershipForm() {
  const [fullName, setFullName] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("Swabi");
  const [occupation, setOccupation] = useState("");
  const [category, setCategory] = useState("");
  const [supportAreas, setSupportAreas] = useState<string[]>([]);
  const [availability, setAvailability] = useState("");
  const [whatsappGroup, setWhatsappGroup] = useState("");
  const [suggestions, setSuggestions] = useState("");
  const [confirmMembership, setConfirmMembership] = useState(false);
  const [confirmPrivacy, setConfirmPrivacy] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const toggleSupport = (option: string) => {
    setSupportAreas((prev) =>
      prev.includes(option) ? prev.filter((item) => item !== option) : [...prev, option]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!category) {
      setError("Please select a membership category. / براہِ کرم ممبرشپ کی قسم منتخب کریں۔");
      return;
    }
    if (supportAreas.length === 0) {
      setError("Please select at least one way you would like to support.");
      return;
    }
    if (!availability) {
      setError("Please select your time availability.");
      return;
    }
    if (!whatsappGroup) {
      setError("Please select whether you want to join WhatsApp group discussions.");
      return;
    }
    if (!confirmMembership || !confirmPrivacy) {
      setError("Please agree to both confirmation checkboxes before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      await fetch(SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          fatherName: fatherName.trim(),
          whatsapp: whatsapp.trim(),
          email: email.trim(),
          city: city.trim(),
          occupation: occupation.trim(),
          category,
          supportAreas,
          availability,
          whatsappGroup,
          suggestions: suggestions.trim(),
          confirmMembership,
          confirmPrivacy,
        }),
      });
      setSubmitted(true);
    } catch {
      setError("Could not submit right now. Please check your internet connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFullName("");
    setFatherName("");
    setWhatsapp("");
    setEmail("");
    setCity("Swabi");
    setOccupation("");
    setCategory("");
    setSupportAreas([]);
    setAvailability("");
    setWhatsappGroup("");
    setSuggestions("");
    setConfirmMembership(false);
    setConfirmPrivacy(false);
    setError("");
    setSubmitted(false);
  };

  if (submitted) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-white p-8 sm:p-12 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-2xl font-bold">
          ✓
        </div>
        <h3 className="text-2xl font-bold text-gray-900">Thank You for Joining Dast-e-Umeed!</h3>
        <p className="mt-2 text-base font-medium text-emerald-800" dir="rtl">
          آپ کا شکریہ کہ آپ نے دستِ امید ویلفیئر کے ساتھ جڑنے میں دلچسپی ظاہر کی۔
        </p>
        <p className="mx-auto mt-3 max-w-xl text-sm text-gray-600">
          Your membership application has been received. Our management will review your application
          and contact you on WhatsApp or phone regarding the next steps.
        </p>
        <p className="mt-2 text-sm font-medium text-gray-700" dir="rtl">
          دستِ امید ویلفیئر – خدمتِ خلق ہمارا عزم۔
        </p>
        <button
          type="button"
          onClick={resetForm}
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
        >
          Submit Another Application
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full space-y-6 rounded-3xl border border-emerald-100 bg-white p-5 sm:p-8 shadow-sm"
    >
      {/* Section A: Personal Information */}
      <div className="space-y-4">
        <div className="border-b border-emerald-100 pb-2">
          <h3 className="text-lg font-bold text-emerald-900">
            Section A: Personal Information / ذاتی معلومات
          </h3>
          <p className="text-xs text-gray-500">
            Fields marked with <span className="text-red-600">*</span> are required.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-800">
              Full Name / پورا نام <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Muhammad Ali"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-800">
              Father&apos;s Name / والد کا نام <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={fatherName}
              onChange={(e) => setFatherName(e.target.value)}
              placeholder="e.g. Ahmad Khan"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-800">
              WhatsApp Number / واٹس ایپ نمبر <span className="text-red-600">*</span>
            </label>
            <input
              type="tel"
              required
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="0300-1234567"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-800">
              Email Address / ای میل (Optional)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@gmail.com"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-800">
              City / شہر <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Swabi"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-800">
              Occupation / پیشہ <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              placeholder="e.g. Student, Teacher, Business"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>
        </div>
      </div>

      {/* Section B: Membership Selection */}
      <div className="space-y-3">
        <div className="border-b border-emerald-100 pb-2">
          <h3 className="text-lg font-bold text-emerald-900">
            Section B: Membership Selection / ممبرشپ کا انتخاب <span className="text-red-600">*</span>
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
              category === "Volunteer / رضاکار"
                ? "border-emerald-600 bg-emerald-50"
                : "border-gray-200 hover:border-emerald-300"
            }`}
          >
            <input
              type="radio"
              name="category"
              value="Volunteer / رضاکار"
              checked={category === "Volunteer / رضاکار"}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 h-4 w-4 text-emerald-700 focus:ring-emerald-600"
            />
            <div>
              <div className="font-semibold text-gray-900">Volunteer / رضاکار</div>
              <p className="mt-1 text-xs text-gray-600">
                Actively participate in ration distribution, meetings, and welfare activities.
              </p>
              <p className="mt-0.5 text-xs text-gray-600" dir="rtl">
                راشن کی تقسیم، میٹنگز اور فلاحی سرگرمیوں میں عملی طور پر حصہ لینا۔
              </p>
            </div>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
              category === "Supporting Member / معاون رکن"
                ? "border-emerald-600 bg-emerald-50"
                : "border-gray-200 hover:border-emerald-300"
            }`}
          >
            <input
              type="radio"
              name="category"
              value="Supporting Member / معاون رکن"
              checked={category === "Supporting Member / معاون رکن"}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 h-4 w-4 text-emerald-700 focus:ring-emerald-600"
            />
            <div>
              <div className="font-semibold text-gray-900">Supporting Member / معاون رکن</div>
              <p className="mt-1 text-xs text-gray-600">
                Support through optional donations, donor connections, guidance, or promotion (no
                fixed fee).
              </p>
              <p className="mt-0.5 text-xs text-gray-600" dir="rtl">
                اختیاری عطیات، ڈونرز سے رابطے، مشورے یا تشہیر کے ذریعے مدد کرنا (کوئی لازمی فیس نہیں
                ہے)۔
              </p>
            </div>
          </label>
        </div>
      </div>

      {/* Section C: Participation & Support */}
      <div className="space-y-4">
        <div className="border-b border-emerald-100 pb-2">
          <h3 className="text-lg font-bold text-emerald-900">
            Section C: Participation &amp; Support / تعاون اور شرکت
          </h3>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-800">
            How would you like to support Dast-e-Umeed? / آپ کس طرح تعاون کرنا چاہیں گے؟{" "}
            <span className="text-red-600">*</span>
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {SUPPORT_OPTIONS.map((opt) => (
              <label
                key={opt}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                  supportAreas.includes(opt)
                    ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-900"
                    : "border-gray-200 text-gray-700 hover:border-emerald-300"
                }`}
              >
                <input
                  type="checkbox"
                  checked={supportAreas.includes(opt)}
                  onChange={() => toggleSupport(opt)}
                  className="h-4 w-4 rounded text-emerald-700 focus:ring-emerald-600"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-800">
              How much time can you give? / آپ کتنا وقت دے سکتے ہیں؟{" "}
              <span className="text-red-600">*</span>
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {AVAILABILITY_OPTIONS.map((opt) => (
                <label
                  key={opt}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                    availability === opt
                      ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-900"
                      : "border-gray-200 text-gray-700 hover:border-emerald-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="availability"
                    value={opt}
                    checked={availability === opt}
                    onChange={(e) => setAvailability(e.target.value)}
                    className="h-4 w-4 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-800">
              WhatsApp Group Discussions? / واٹس ایپ گروپ میں شرکت؟{" "}
              <span className="text-red-600">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {["Yes / جی ہاں", "No / نہیں"].map((opt) => (
                <label
                  key={opt}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition ${
                    whatsappGroup === opt
                      ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-900"
                      : "border-gray-200 text-gray-700 hover:border-emerald-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="whatsappGroup"
                    value={opt}
                    checked={whatsappGroup === opt}
                    onChange={(e) => setWhatsappGroup(e.target.value)}
                    className="h-4 w-4 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Section D: Suggestions */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-800">
          Do you have any suggestions or ideas for Dast-e-Umeed? / دستِ امید کے لیے کوئی مشورہ؟
          (Optional)
        </label>
        <textarea
          rows={3}
          value={suggestions}
          onChange={(e) => setSuggestions(e.target.value)}
          placeholder="Write your suggestions here..."
          className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
        />
      </div>

      {/* Section E: Confirmations */}
      <div className="space-y-3 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4">
        <label className="flex cursor-pointer items-start gap-3 text-sm text-gray-800">
          <input
            type="checkbox"
            checked={confirmMembership}
            onChange={(e) => setConfirmMembership(e.target.checked)}
            className="mt-1 h-4 w-4 rounded text-emerald-700 focus:ring-emerald-600"
          />
          <span>
            I understand that submitting this form does not automatically guarantee membership. My
            application will be reviewed and approved by Dast-e-Umeed Welfare management.{" "}
            <span className="block text-xs text-gray-600 mt-0.5" dir="rtl">
              میں سمجھتا/سمجھتی ہوں کہ یہ فارم جمع کروانے سے ممبرشپ خودکار طور پر منظور نہیں ہوگی۔
              میری درخواست کا جائزہ دستِ امید ویلفیئر کی انتظامیہ لے گی۔
            </span>
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 text-sm text-gray-800">
          <input
            type="checkbox"
            checked={confirmPrivacy}
            onChange={(e) => setConfirmPrivacy(e.target.checked)}
            className="mt-1 h-4 w-4 rounded text-emerald-700 focus:ring-emerald-600"
          />
          <span>
            I agree that Dast-e-Umeed Welfare may contact me through WhatsApp or phone regarding
            membership and organizational activities. My personal information will not be publicly
            shared.{" "}
            <span className="block text-xs text-gray-600 mt-0.5" dir="rtl">
              میں رضامند ہوں کہ دستِ امید ویلفیئر ممبرشپ اور تنظیمی سرگرمیوں کے حوالے سے مجھ سے واٹس
              ایپ یا فون کے ذریعے رابطہ کر سکتی ہے۔ میری ذاتی معلومات عوامی طور پر شیئر نہیں کی جائیں
              گی۔
            </span>
          </span>
        </label>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto rounded-xl bg-emerald-700 px-8 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Submitting Application..." : "Submit Membership Application"}
        </button>
      </div>
    </form>
  );
}