import React from "react";
import type { DocumentInput, ParsedBlock } from "../../types/document";
import type { SignatureProfile } from "../../types/signature";
import { hasUrdu, formatMeetingTime, formatOfficialDate } from "../../utils/formatter";
import { findActiveSignatureByName, findSignatoryByIdOrName } from "../../utils/signatureStorage";
import { SignatureImage } from "../signatures/SignatureImage";

export const DocumentBodyView: React.FC<{
  doc: DocumentInput;
  blocks: ParsedBlock[];
  pageIndex: number;
  totalPages: number;
  signatureProfiles?: SignatureProfile[];
}> = ({ doc, signatureProfiles = [] }) => {
  const embedSigs = doc.includeDigitalSignatures !== false;

  // 1. RATION RECEIVING SLIP (Unchanged — Strict 1-Page A4)
  if (doc.templateId === "ration_slip") {
    return (
      <div className="doc-standard-body space-y-3.5 text-black bg-white">
        <div className="border-b border-black pb-1.5 text-center">
          <h2 className="text-lg font-bold text-black tracking-wide uppercase">
            RATION RECEIVING SLIP
          </h2>
        </div>

        <div className="grid grid-cols-2 border border-gray-500 text-[13px] bg-white">
          <div data-ration-date="true" className="px-3 py-2 border-r border-gray-500 flex items-center justify-between gap-2 whitespace-nowrap">
            <span className="font-bold text-black">Receiving Date:</span>
            <span data-ration-val="true" className="font-medium text-black">{doc.date || ""}</span>
          </div>
          <div data-ration-ref="true" className="px-3 py-2 flex items-center justify-between gap-2 whitespace-nowrap">
            <span className="font-bold text-black">Slip Reference No.:</span>
            <span data-ration-val="true" className="font-medium text-black">{doc.referenceNo || ""}</span>
          </div>
        </div>

        <table className="w-full border-collapse border border-gray-500 text-xs text-black table-fixed">
          <tbody>
            <tr className="border-b border-gray-400">
              <td className="w-[40%] px-2.5 py-2 border-r border-gray-400 align-middle bg-white">
                <div className="flex items-baseline justify-start gap-1.5 flex-wrap">
                  <span className="font-semibold text-xs text-black" dir="ltr">1. Beneficiary Name</span>
                  <span className="text-gray-400">/</span>
                  <span className="urdu-text font-bold text-black bidi-auto" style={{ fontSize: "20px", lineHeight: "1.9" }} dir="rtl">راشن وصول کرنے والے کا نام</span>
                </div>
              </td>
              <td className="w-[60%] px-3 py-3 align-middle font-medium text-[13.5px] text-black bg-white min-h-[36px]" dir="auto">
                {doc.recipientName || ""}
              </td>
            </tr>

            <tr className="border-b border-gray-400">
              <td className="px-2.5 py-2 border-r border-gray-400 align-middle bg-white">
                <div className="flex items-baseline justify-start gap-1.5 flex-wrap">
                  <span className="font-semibold text-xs text-black" dir="ltr">2. Mobile Number</span>
                  <span className="text-gray-400">/</span>
                  <span className="urdu-text font-bold text-black bidi-auto" style={{ fontSize: "20px", lineHeight: "1.9" }} dir="rtl">موبائل نمبر</span>
                </div>
              </td>
              <td className="px-3 py-3 align-middle font-medium text-[13.5px] text-black bg-white min-h-[36px]" dir="ltr">
                {doc.recipientPhone || ""}
              </td>
            </tr>

            <tr className="border-b border-gray-400">
              <td className="px-3 py-2 border-r border-gray-400 align-middle bg-white">
                <div className="flex items-baseline justify-start gap-1.5 flex-wrap">
                  <span className="font-semibold text-xs text-black" dir="ltr">3. CNIC No.</span>
                  <span className="text-gray-400">/</span>
                  <span className="urdu-text font-bold text-black bidi-auto" style={{ fontSize: "20px", lineHeight: "1.9" }} dir="rtl">شناختی کارڈ نمبر</span>
                </div>
              </td>
              <td className="px-3 py-3 align-middle font-medium text-[13.5px] text-black bg-white min-h-[36px]" dir="ltr">
                {doc.recipientCnic || ""}
              </td>
            </tr>

            <tr className="border-b border-gray-400">
              <td className="px-2.5 py-2 border-r border-gray-400 align-middle bg-white">
                <div className="flex items-baseline justify-start gap-1.5 flex-wrap">
                  <span className="font-semibold text-xs text-black" dir="ltr">4. Complete Address</span>
                  <span className="text-gray-400">/</span>
                  <span className="urdu-text font-bold text-black bidi-auto" style={{ fontSize: "20px", lineHeight: "1.9" }} dir="rtl">مکمل پتہ</span>
                </div>
              </td>
              <td className="px-3 py-3 align-middle font-medium text-[13.5px] text-black bg-white min-h-[36px]" dir="auto">
                {doc.recipientAddress || ""}
              </td>
            </tr>

            <tr>
              <td className="px-2.5 py-2 border-r border-gray-400 align-top bg-white">
                <div className="flex items-baseline justify-start gap-1.5 flex-wrap">
                  <span className="font-semibold text-xs text-black" dir="ltr">5. Ration Details</span>
                  <span className="text-gray-400">/</span>
                  <span className="urdu-text font-bold text-black bidi-auto" style={{ fontSize: "20px", lineHeight: "1.9" }} dir="rtl">راشن کی تفصیلات</span>
                </div>
              </td>
              <td className="px-3 py-2 align-top bg-white break-words">
                <div
                  className="rich-doc-content text-[13.5px] text-black leading-[1.7] min-h-[96px]"
                  dangerouslySetInnerHTML={{ __html: doc.contentHtml || "<p></p>" }}
                />
              </td>
            </tr>
          </tbody>
        </table>

        <div className="border-t border-b border-gray-300 py-2.5 px-2">
          <p
            className="urdu-text font-bold text-black text-center" style={{ textAlign: "center", fontSize: "22px", lineHeight: "2.2" }}
          >
            &ldquo;میں تصدیق کرتا/کرتی ہوں کہ مجھے دستِ امید ویلفیئر کی جانب سے مذکورہ بالا راشن مکمل طور پر اور باعزت طریقے سے موصول ہو گیا ہے۔&rdquo;
          </p>
        </div>

        <div className="signature-block grid grid-cols-2 gap-6 pt-2 items-start text-black bg-white">
          <div>
            <div className="pb-1.5 border-b border-gray-400 space-y-0.5">
              <div className="font-bold text-xs text-black leading-snug" dir="ltr">
                Recipient Signature / Thumb Impression
              </div>
              <div className="urdu-text font-bold text-black bidi-auto" style={{ fontSize: "18px", lineHeight: "1.9" }} dir="rtl">وصول کنندہ کے دستخط / انگوٹھے کا نشان</div>
            </div>
            <div className="pt-24 pb-1">
              <div className="border-b border-black w-full" />
            </div>
          </div>

          <div>
            <div className="pb-1.5 border-b border-gray-400 space-y-0.5">
              <div className="font-bold text-xs text-black leading-snug" dir="ltr">
                Authorized Representative / Delivery Person
              </div>
              <div className="urdu-text font-bold text-black bidi-auto" style={{ fontSize: "18px", lineHeight: "1.9" }} dir="rtl">نمائندہ / راشن پہنچانے والے کے دستخط</div>
            </div>

                                                <div data-ration-delivery-list="true" className="divide-y divide-gray-300 text-right">
              {(doc.selectedDeliveryPersons || []).map((person, idx) => (
                <div key={person.id} className="py-2.5 text-[13px] text-black leading-snug text-right space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold shrink-0">{idx + 1}.</span>
                    <div className="flex-1 text-right whitespace-normal" dir="auto">
                      <strong className="font-bold">{person.name}</strong>
                      {person.fatherName ? <span> | S/O {person.fatherName}</span> : null}
                      {person.mobile ? <span dir="ltr" className="whitespace-nowrap"> | {person.mobile}</span> : null}
                    </div>
                  </div>
                  <div className="flex items-end gap-2 pl-5 pt-1">
                    <span className="text-[12.5px] font-semibold text-black shrink-0">Signature:</span>
                    <div className="flex-1 border-b border-black pb-0.5 min-h-[42px]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. MINUTES OF MEETING (Multi-Page A4, Per-Signatory Independent Controls)
  if (doc.templateId === "meeting_minutes") {
    const participantsList = [
      ...(doc.selectedParticipants || []),
      ...(doc.customParticipants
        ? doc.customParticipants.split(",").map((s) => s.trim()).filter(Boolean)
        : []),
    ];
    const cleanAgenda = (doc.agendaItems || []).map((a) => a.trim()).filter(Boolean);
    const formattedTime = formatMeetingTime(doc.meetingTime);

    const showPresident = doc.includePresidentSignature !== false;
    const showSecretary = doc.includeSecretarySignature !== false;

    const presidentName = doc.presidentName || "Komail Ali Khan";
    const secretaryName = doc.secretaryName || "Danyal Siraj";

    const usePresidentSig = embedSigs && doc.usePresidentDigitalSignature !== false;
    const useSecretarySig = embedSigs && doc.useSecretaryDigitalSignature !== false;

    const presidentProfile = usePresidentSig ? findActiveSignatureByName(signatureProfiles, presidentName) : undefined;
    const secretaryProfile = useSecretarySig ? findActiveSignatureByName(signatureProfiles, secretaryName) : undefined;
    const presidentSig = presidentProfile?.imageDataUrl || null;
    const secretarySig = secretaryProfile?.imageDataUrl || null;

    const extraSignatories = (doc.extraSignatoryIds || [])
      .map((id) => signatureProfiles.find((p) => p.id === id))
      .filter((p): p is SignatureProfile => Boolean(p));

    const allSignatories: { key: string; name: string; designation: string; img: string | null; scale?: number }[] = [];
    if (showPresident) {
      allSignatories.push({
        key: "president",
        name: presidentName,
        designation: "President",
        img: presidentSig || null,
        scale: presidentProfile?.scale,
      });
    }
    if (showSecretary) {
      allSignatories.push({
        key: "secretary",
        name: secretaryName,
        designation: "Information Secretary",
        img: secretarySig || null,
        scale: secretaryProfile?.scale,
      });
    }
    for (const extra of extraSignatories) {
      const useExtraSig = embedSigs && doc.extraSignatoryDigitalMap?.[extra.id] !== false;
      allSignatories.push({
        key: extra.id,
        name: extra.fullName,
        designation: extra.designation,
        img: useExtraSig && extra.isActive ? extra.imageDataUrl : null,
        scale: extra.scale,
      });
    }

    const sigGridCols =
      allSignatories.length === 1
        ? "grid-cols-1 max-w-xs mx-auto"
        : allSignatories.length === 3
        ? "grid-cols-3 gap-8"
        : "grid-cols-2 gap-14";

    return (
      <div className="doc-standard-body space-y-5 text-black bg-white">
        <div className="border-b border-black pb-2">
          <h2
            className={`text-lg font-bold text-black tracking-tight ${hasUrdu(doc.title) ? "urdu-text text-xl" : ""}`}
            dir="auto"
          >
            {doc.title || "Minutes of Meeting"}
          </h2>
        </div>

        <table className="w-full border-collapse border border-gray-400 text-xs text-black">
          <tbody>
            <tr className="border-b border-gray-300">
              <td className="w-1/2 px-3 py-2 border-r border-gray-300">
                <span className="font-semibold text-gray-700">Meeting Date: </span>
                <span className="font-medium text-black">{doc.date || "—"}</span>
              </td>
              <td className="w-1/2 px-3 py-2">
                <span className="font-semibold text-gray-700">Meeting Time: </span>
                <span className="font-medium text-black">{formattedTime}</span>
              </td>
            </tr>
            <tr className="border-b border-gray-300">
              <td className="px-3 py-2 border-r border-gray-300">
                <span className="font-semibold text-gray-700">Reference No.: </span>
                <span className="font-medium text-black">{doc.referenceNo || "—"}</span>
              </td>
              <td className="px-3 py-2">
                <span className="font-semibold text-gray-700">Venue / Platform: </span>
                <span className="font-medium text-black" dir="auto">{doc.meetingLocation || "—"}</span>
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="px-3 py-2">
                <span className="font-semibold text-gray-700">Participants: </span>
                <span className="font-medium text-black" dir="auto">
                  {participantsList.length > 0 ? participantsList.join(", ") : "—"}
                </span>
              </td>
            </tr>
          </tbody>
        </table>

        {cleanAgenda.length > 0 && (
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-black border-b border-gray-400 pb-1 mb-2">
              Meeting Agenda
            </h3>
            <ol className="list-decimal pl-5 space-y-1 text-xs text-black">
              {cleanAgenda.map((item, idx) => (
                <li key={idx} dir="auto" className={hasUrdu(item) ? "urdu-text text-sm" : ""}>
                  {item}
                </li>
              ))}
            </ol>
          </div>
        )}

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-black border-b border-gray-400 pb-1 mb-2">
            Discussion &amp; Decisions
          </h3>
          <div
            className="rich-doc-content text-xs text-black"
            dangerouslySetInnerHTML={{ __html: doc.contentHtml || "<p></p>" }}
          />
        </div>

        {(doc.decisions || doc.actionItems || doc.nextMeeting) && (
          <div className="border-t border-b border-gray-300 py-2.5 space-y-1.5 text-xs text-black">
            {doc.decisions && (
              <p dir="auto">
                <strong className="font-bold text-black">Key Decisions:</strong> {doc.decisions}
              </p>
            )}
            {doc.actionItems && (
              <p dir="auto">
                <strong className="font-bold text-black">Action Items &amp; Responsibilities:</strong> {doc.actionItems}
              </p>
            )}
            {doc.nextMeeting && (
              <p dir="auto">
                <strong className="font-bold text-black">Next Meeting:</strong> {doc.nextMeeting}
              </p>
            )}
          </div>
        )}

        {allSignatories.length > 0 && (
          <div className={`signature-block grid ${sigGridCols} pt-14 text-xs text-black items-end`}>
            {allSignatories.map((sig) => (
              <div key={sig.key} className="text-center flex flex-col justify-end">
                <div className="min-h-[64px] flex items-end justify-center pb-1.5">
                  {sig.img && (
                    <SignatureImage
                      src={sig.img}
                      alt={`${sig.name} Signature`}
                      maxHeightPx={60}
                      maxWidthPx={180}
                      scale={sig.scale}
                      align="center"
                    />
                  )}
                </div>
                <div className="border-t border-black pt-2">
                  <p className="font-bold text-black text-sm">{sig.name}</p>
                  <p className="text-[11px] text-gray-700 mt-0.5">{sig.designation}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 4. RESIGNATION LETTER (Submission distinct from formal acceptance)
  if (doc.templateId === "resignation_letter") {
    const presidentProfile = findSignatoryByIdOrName(
      signatureProfiles,
      doc.presidentSignatoryId,
      doc.presidentName || "Komail Ali Khan"
    );
    const memberProfile = findSignatoryByIdOrName(
      signatureProfiles,
      doc.memberSignatoryId,
      doc.memberName
    );

    const presidentName = presidentProfile?.fullName || doc.presidentName || "Komail Ali Khan";
    const presidentDesig = presidentProfile?.designation || "President";
    const memberName = doc.memberName || memberProfile?.fullName || "Member";
    const memberDesig = doc.memberDesignation || memberProfile?.designation || "Member";

    const preparedProfile = findSignatoryByIdOrName(
      signatureProfiles,
      doc.preparedBySignatoryId || "sig-danyal-siraj",
      doc.preparedBy || "Danyal Siraj"
    );
    const preparedName = preparedProfile?.fullName || doc.preparedBy || "Danyal Siraj";
    const preparedDesig = preparedProfile?.designation || "Information Secretary";

    const showMember = doc.includeMemberSignature !== false;
    const showPrepared = doc.includePreparedBy !== false;
    const showPresident = doc.includePresidentApprovalSignature !== false;

    const memberSig =
      embedSigs && doc.useMemberDigitalSignature !== false && memberProfile?.isActive
        ? memberProfile.imageDataUrl
        : null;
    const presidentSig =
      embedSigs && doc.usePresidentApprovalDigitalSignature !== false && presidentProfile?.isActive
        ? presidentProfile.imageDataUrl
        : null;

    const preparedSig =
      embedSigs && doc.usePreparedByDigitalSignature !== false && preparedProfile?.isActive
        ? preparedProfile.imageDataUrl
        : null;
    return (
      <div className="doc-standard-body space-y-4 text-black bg-white text-[11pt]">
        <div className="meta-row flex items-center justify-between gap-4 border-b border-gray-400 pb-1.5 text-[10pt] whitespace-nowrap text-black">
          <div>
            <span className="font-bold">Ref. No.: </span>
            <span>{doc.referenceNo || "—"}</span>
          </div>
          <div>
            <span className="font-bold">Date: </span>
            <span>{formatOfficialDate(doc.date)}</span>
          </div>
        </div>

        <div className="border-b border-black pb-1.5 text-[12pt] text-black leading-snug" dir="auto">
          <span className="font-bold uppercase tracking-wide text-black mr-1.5">Subject:</span>
          <span className="font-bold text-black">
            {doc.subject || "Resignation from Organizational Position / Membership"}
          </span>
        </div>

        <table className="w-full border-collapse border border-gray-400 text-xs text-black">
          <tbody>
            <tr className="border-b border-gray-300">
              <td className="w-1/2 px-3 py-1.5 border-r border-gray-300">
                <span className="font-semibold">Member Name: </span>
                <span dir="auto">{doc.memberName || "—"}</span>
              </td>
              <td className="w-1/2 px-3 py-1.5">
                <span className="font-semibold">Father&apos;s Name: </span>
                <span dir="auto">{doc.fatherName || "—"}</span>
              </td>
            </tr>
            <tr className="border-b border-gray-300">
              <td className="px-3 py-1.5 border-r border-gray-300">
                <span className="font-semibold">Designation: </span>
                <span dir="auto">{doc.memberDesignation || "—"}</span>
              </td>
              <td className="px-3 py-1.5">
                <span className="font-semibold">Mobile Number: </span>
                <span dir="ltr">{doc.memberPhone || "—"}</span>
              </td>
            </tr>
            <tr>
              <td className="px-3 py-1.5 border-r border-gray-300">
                <span className="font-semibold">Effective Resignation Date: </span>
                <span>{formatOfficialDate(doc.effectiveDate)}</span>
              </td>
              <td className="px-3 py-1.5">
                <span className="font-semibold">Status: </span>
                <span>Submitted (Pending Formal Acceptance)</span>
              </td>
            </tr>
          </tbody>
        </table>

        <div
          className="rich-doc-content text-[11pt] text-black leading-[1.2] text-justify min-h-[160px]"
          dangerouslySetInnerHTML={{ __html: doc.contentHtml || "<p></p>" }}
        />

        {doc.resignationReason && (
          <p className="text-xs text-black" dir="auto">
            <strong className="font-bold">Reason for Resignation:</strong> {doc.resignationReason}
          </p>
        )}

        {doc.additionalRemarks && (
          <p className="text-xs text-black" dir="auto">
            <strong className="font-bold">Additional Remarks:</strong> {doc.additionalRemarks}
          </p>
        )}

        {(showMember || showPrepared || showPresident) && (
          <div
            className={`signature-block grid ${
              [showMember, showPrepared, showPresident].filter(Boolean).length === 3
                ? "grid-cols-3 gap-6"
                : [showMember, showPrepared, showPresident].filter(Boolean).length === 2
                  ? "grid-cols-2 gap-10"
                  : "grid-cols-1 max-w-xs"
            } pt-8 text-[10.5pt] text-black items-start`}
          >
            {showMember && (
              <div className="space-y-1">
                <p className="font-bold uppercase tracking-wider text-[9.5pt] text-black border-b border-black pb-1">
                  Submitted By (Resigning Member)
                </p>
                <p className="pt-1">
                  <span className="font-semibold">Name: </span>
                  <span>{memberName}</span>
                </p>
                <p>
                  <span className="font-semibold">Designation: </span>
                  <span>{memberDesig}</span>
                </p>
                <div className="pt-2">
                  <div className="flex items-end gap-2">
                    <span className="font-semibold shrink-0 pb-0.5">Signature:</span>
                    <div className="flex-1 border-b border-black pb-1 min-h-[76px] flex items-end justify-center">
                      {memberSig && (
                        <SignatureImage
                          src={memberSig}
                          alt={`${memberName} Signature`}
                          maxHeightPx={58}
                          maxWidthPx={160}
                          scale={memberProfile?.scale}
                          align="center"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {showPrepared && (
              <div className="space-y-1">
                <p className="font-bold uppercase tracking-wider text-[9.5pt] text-black border-b border-black pb-1">
                  Prepared By
                </p>
                <p className="pt-1">
                  <span className="font-semibold">Name: </span>
                  <span>{preparedName}</span>
                </p>
                <p>
                  <span className="font-semibold">Designation: </span>
                  <span>{preparedDesig}</span>
                </p>
                <div className="pt-2">
                  <div className="flex items-end gap-2">
                    <span className="font-semibold shrink-0 pb-0.5">Signature:</span>
                    <div className="flex-1 border-b border-black pb-1 min-h-[76px] flex items-end justify-center">
                      {preparedSig && (
                        <SignatureImage
                          src={preparedSig}
                          alt={`${preparedName} Signature`}
                          maxHeightPx={58}
                          maxWidthPx={160}
                          scale={preparedProfile?.scale}
                          align="center"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {showPresident && (
              <div className="space-y-1">
                <p className="font-bold uppercase tracking-wider text-[9.5pt] text-black border-b border-black pb-1">
                  Acknowledged / Reviewed By
                </p>
                <p className="pt-1">
                  <span className="font-semibold">Name: </span>
                  <span>{presidentName}</span>
                </p>
                <p>
                  <span className="font-semibold">Designation: </span>
                  <span>{presidentDesig}</span>
                </p>
                <div className="pt-2">
                  <div className="flex items-end gap-2">
                    <span className="font-semibold shrink-0 pb-0.5">Signature:</span>
                    <div className="flex-1 border-b border-black pb-1 min-h-[76px] flex items-end justify-center">
                      {presidentSig && (
                        <SignatureImage
                          src={presidentSig}
                          alt={`${presidentName} Signature`}
                          maxHeightPx={58}
                          maxWidthPx={160}
                          scale={presidentProfile?.scale}
                          align="center"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // 5. WELCOME LETTER – NEW MEMBER
  if (doc.templateId === "welcome_letter") {
    const presidentProfile = findSignatoryByIdOrName(
      signatureProfiles,
      doc.presidentSignatoryId,
      doc.presidentName || "Komail Ali Khan"
    );
    const presidentName = presidentProfile?.fullName || doc.presidentName || "Komail Ali Khan";
    const presidentDesig = presidentProfile?.designation || "President";
    const showPresident = doc.includePresidentApprovalSignature !== false;
    const presidentSig =
      embedSigs && doc.usePresidentApprovalDigitalSignature !== false && presidentProfile?.isActive
        ? presidentProfile.imageDataUrl
        : null;

    return (
      <div className="doc-standard-body space-y-4 text-black bg-white text-[11pt]">
        <div className="meta-row flex items-center justify-between gap-4 border-b border-gray-400 pb-1.5 text-[10pt] whitespace-nowrap text-black">
          <div>
            <span className="font-bold">Ref. No.: </span>
            <span>{doc.referenceNo || "—"}</span>
          </div>
          <div>
            <span className="font-bold">Date: </span>
            <span>{formatOfficialDate(doc.date)}</span>
          </div>
        </div>

        <div className="border-b border-black pb-1.5 text-[12pt] font-bold text-[#065F46] leading-snug" dir="auto">
          <span className="font-bold uppercase tracking-wide mr-1.5">Subject:</span>
          <span className="font-bold">
            {doc.subject || "Welcome to Dast-e-Umeed Welfare"}
          </span>
        </div>

        <table className="w-full border-collapse border border-gray-400 text-xs text-black">
          <tbody>
            <tr className="border-b border-gray-300">
              <td className="w-1/2 px-3 py-1.5 border-r border-gray-300">
                <span className="font-semibold">Member Name: </span>
                <span dir="auto">{doc.memberName || "—"}</span>
              </td>
              <td className="w-1/2 px-3 py-1.5">
                <span className="font-semibold">Father&apos;s Name: </span>
                <span dir="auto">{doc.fatherName || "—"}</span>
              </td>
            </tr>
            <tr className="border-b border-gray-300">
              <td className="px-3 py-1.5 border-r border-gray-300">
                <span className="font-semibold">Designation / Category: </span>
                <span dir="auto">{doc.memberDesignation || "—"}</span>
              </td>
              <td className="px-3 py-1.5">
                <span className="font-semibold">Mobile Number: </span>
                <span dir="ltr">{doc.memberPhone || "—"}</span>
              </td>
            </tr>
            <tr>
              <td className="px-3 py-1.5 border-r border-gray-300">
                <span className="font-semibold">Membership ID: </span>
                <span>{doc.membershipId || "—"}</span>
              </td>
              <td className="px-3 py-1.5">
                <span className="font-semibold">Joining Date: </span>
                <span>{formatOfficialDate(doc.joiningDate)}</span>
              </td>
            </tr>
          </tbody>
        </table>

        <div
          className="rich-doc-content text-[11pt] text-black leading-[1.2] text-justify min-h-[180px]"
          dangerouslySetInnerHTML={{ __html: doc.contentHtml || "<p></p>" }}
        />

        {showPresident && (
          <div className="signature-block grid grid-cols-1 max-w-xs pt-8 text-[11pt] text-black items-start">
            <div className="space-y-1">
              <p className="font-bold uppercase tracking-wider text-[10pt] text-black border-b border-black pb-1">
                President
              </p>
              <p className="pt-1">
                <span className="font-semibold">Name: </span>
                <span>{presidentName}</span>
              </p>
              <p>
                <span className="font-semibold">Designation: </span>
                <span>{presidentDesig}</span>
              </p>
              <div className="pt-2">
                <div className="flex items-end gap-2">
                  <span className="font-semibold shrink-0 pb-0.5">Signature:</span>
                  <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                    {presidentSig && (
                      <SignatureImage
                        src={presidentSig}
                        alt={`${presidentName} Signature`}
                        maxHeightPx={64}
                        maxWidthPx={200}
                        scale={presidentProfile?.scale}
                        align="center"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 6. MEMBERSHIP APPLICATION FORM
  if (doc.templateId === "membership_application") {
    const preparedProfile = findSignatoryByIdOrName(
      signatureProfiles,
      doc.preparedBySignatoryId || "sig-danyal-siraj",
      doc.preparedBy || "Danyal Siraj"
    );
    const approvedProfile = findSignatoryByIdOrName(
      signatureProfiles,
      doc.approvedBySignatoryId || doc.presidentSignatoryId || "sig-komail-ali-khan",
      doc.approvedBy || doc.presidentName || "Komail Ali Khan"
    );
    const memberProfile = doc.memberSignatoryId
      ? findSignatoryByIdOrName(signatureProfiles, doc.memberSignatoryId, doc.memberName)
      : null;

    const preparedName = preparedProfile?.fullName || doc.preparedBy || "Danyal Siraj";
    const preparedDesig = preparedProfile?.designation || "Information Secretary";
    const approvedName = approvedProfile?.fullName || doc.approvedBy || doc.presidentName || "Komail Ali Khan";
    const approvedDesig = approvedProfile?.designation || "President";
    const applicantName = doc.memberName || memberProfile?.fullName || "Applicant";

    const showApplicant = doc.includeMemberSignature !== false;
    const showPrepared = doc.includePreparedBy !== false;
    const showApproved = doc.includeApprovedBy !== false && doc.includePresidentApprovalSignature !== false;
    const sigCount = [showApplicant, showPrepared, showApproved].filter(Boolean).length;
    const sigGridClass =
      sigCount === 3 ? "grid-cols-3 gap-6" : sigCount === 2 ? "grid-cols-2 gap-10" : "grid-cols-1 max-w-xs";

    const applicantSig =
      embedSigs && doc.useMemberDigitalSignature !== false && memberProfile?.isActive
        ? memberProfile.imageDataUrl
        : null;
    const preparedSig =
      embedSigs && doc.usePreparedByDigitalSignature !== false && preparedProfile?.isActive
        ? preparedProfile.imageDataUrl
        : null;
    const useApprovedDigital =
      doc.useApprovedByDigitalSignature !== undefined
        ? doc.useApprovedByDigitalSignature
        : doc.usePresidentApprovalDigitalSignature !== false;
    const approvedSig =
      embedSigs && useApprovedDigital && approvedProfile?.isActive
        ? approvedProfile.imageDataUrl
        : null;

    const hasContent =
      Boolean(doc.contentHtml) &&
      doc.contentHtml.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, "").trim() !== "";

    const joinReasonText =
      doc.joinReason && doc.joinReason.trim() !== ""
        ? doc.joinReason
        : "I want to join Dast-e-Umeed Welfare to contribute my time and skills toward helping deserving families in our community with dignity, transparency, and compassion.";

    return (
      <div className="doc-standard-body space-y-3.5 text-black bg-white text-[10.5pt]">
        <div className="meta-row flex items-center justify-between gap-4 border-b border-black pb-1.5 text-[10pt] whitespace-nowrap">
          <div><span className="font-bold">Ref. No.: </span><span>{doc.referenceNo || "—"}</span></div>
          <div><span className="font-bold">Date: </span><span>{formatOfficialDate(doc.date)}</span></div>
        </div>

        <div className="border-y-2 border-black px-3 py-2 flex items-center justify-between gap-3 bg-gray-50">
          <h2 className="text-[13pt] font-bold text-black uppercase tracking-wide m-0">
            Membership Application Form
          </h2>
          <span className="text-[9pt] font-semibold uppercase tracking-wider text-black bg-white border border-black px-2 py-0.5 whitespace-nowrap">
            {doc.membershipCategory || "General Member"}
          </span>
        </div>

        <div className="space-y-0">
          <div className="bg-gray-100 border border-black border-b-0 text-black text-[9pt] font-bold uppercase tracking-wider px-2.5 py-1">
            1. Applicant Information
          </div>
          <table className="w-full border-collapse border border-black text-[10pt]">
            <tbody>
              <tr className="border-b border-black">
                <td className="w-1/2 px-2.5 py-2 border-r border-black">
                  <div className="text-[8pt] uppercase text-gray-600 font-semibold">Full Name</div>
                  <div className="font-medium text-black" dir="auto">{doc.memberName || "—"}</div>
                </td>
                <td className="w-1/2 px-2.5 py-2">
                  <div className="text-[8pt] uppercase text-gray-600 font-semibold">Father&apos;s Name</div>
                  <div className="font-medium text-black" dir="auto">{doc.fatherName || "—"}</div>
                </td>
              </tr>
              <tr className="border-b border-black">
                <td className="px-2.5 py-2 border-r border-black">
                  <div className="text-[8pt] uppercase text-gray-600 font-semibold">WhatsApp Number</div>
                  <div className="text-black" dir="ltr">{doc.whatsappNumber || doc.memberPhone || "—"}</div>
                </td>
                <td className="px-2.5 py-2">
                  <div className="text-[8pt] uppercase text-gray-600 font-semibold">Membership Category</div>
                  <div className="text-black">{doc.membershipCategory || "General Member"}</div>
                </td>
              </tr>
              <tr>
                <td colSpan={2} className="px-2.5 py-2">
                  <div className="text-[8pt] uppercase text-gray-600 font-semibold">Complete Address</div>
                  <div className="text-black" dir="auto">{doc.completeAddress || "—"}</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="space-y-0">
          <div className="bg-gray-100 border border-black border-b-0 text-black text-[9pt] font-bold uppercase tracking-wider px-2.5 py-1">
            2. Statement &amp; Declaration
          </div>
          <div className="border border-black px-3 py-2.5 text-[9.5pt] space-y-2" dir="auto">
            <div>
              <strong>Why do you want to join Dast-e-Umeed Welfare?</strong>
              <p className="mt-0.5 leading-snug text-black">{joinReasonText}</p>
            </div>
            <div className="border-t border-gray-400 pt-2">
              <strong>Applicant Declaration:</strong>{" "}
              <span>
                {doc.applicantDeclaration ||
                  "I declare that the above information is accurate and I agree to follow the rules and code of conduct of Dast-e-Umeed Welfare."}
              </span>
            </div>
          </div>
        </div>

        {hasContent && (
          <div
            className="rich-doc-content text-[10.5pt] leading-[1.3] text-justify pt-1"
            dangerouslySetInnerHTML={{ __html: doc.contentHtml }}
          />
        )}

        {sigCount > 0 && (
          <div className={`signature-block grid ${sigGridClass} pt-6 text-[10pt] items-start`}>
            {showApplicant && (
              <div className="space-y-1">
                <p className="font-bold uppercase text-[9pt] border-b border-black pb-0.5">Applicant Signature</p>
                <p className="text-[9.5pt] truncate"><strong>{applicantName}</strong></p>
                <div className="border-b border-black pb-1 min-h-[62px] flex items-end justify-center">
                  {applicantSig && <SignatureImage src={applicantSig} alt={applicantName} maxHeightPx={52} maxWidthPx={150} scale={memberProfile?.scale} align="center" />}
                </div>
              </div>
            )}
            {showPrepared && (
              <div className="space-y-1">
                <p className="font-bold uppercase text-[9pt] border-b border-black pb-0.5">Prepared By</p>
                <p className="text-[9.5pt]"><strong>{preparedName}</strong><br /><span className="text-[8.5pt] text-gray-700">{preparedDesig}</span></p>
                <div className="border-b border-black pb-1 min-h-[50px] flex items-end justify-center">
                  {preparedSig && <SignatureImage src={preparedSig} alt={preparedName} maxHeightPx={46} maxWidthPx={150} scale={preparedProfile?.scale} align="center" />}
                </div>
              </div>
            )}
            {showApproved && (
              <div className="space-y-1">
                <p className="font-bold uppercase text-[9pt] border-b border-black pb-0.5">Approved By</p>
                <p className="text-[9.5pt]"><strong>{approvedName}</strong><br /><span className="text-[8.5pt] text-gray-700">{approvedDesig}</span></p>
                <div className="border-b border-black pb-1 min-h-[50px] flex items-end justify-center">
                  {approvedSig && <SignatureImage src={approvedSig} alt={approvedName} maxHeightPx={46} maxWidthPx={150} scale={approvedProfile?.scale} align="center" />}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // 7. APPOINTMENT LETTER
  if (doc.templateId === "appointment_letter") {
    const presidentProfile = findSignatoryByIdOrName(signatureProfiles, doc.presidentSignatoryId, doc.presidentName || "Komail Ali Khan");
    const memberProfile = findSignatoryByIdOrName(signatureProfiles, doc.memberSignatoryId, doc.memberName);
    const presidentName = presidentProfile?.fullName || doc.presidentName || "Komail Ali Khan";
    const presidentDesig = presidentProfile?.designation || "President";
    const memberName = doc.memberName || memberProfile?.fullName || "Appointee";
    const showMember = doc.includeMemberSignature !== false;
    const showPresident = doc.includePresidentApprovalSignature !== false;
    const memberSig = embedSigs && doc.useMemberDigitalSignature !== false && memberProfile?.isActive ? memberProfile.imageDataUrl : null;
    const presidentSig = embedSigs && doc.usePresidentApprovalDigitalSignature !== false && presidentProfile?.isActive ? presidentProfile.imageDataUrl : null;

    return (
      <div className="doc-standard-body space-y-3.5 text-black bg-white text-[11pt]">
        <div className="meta-row flex items-center justify-between gap-4 border-b border-gray-400 pb-1.5 text-[10pt] whitespace-nowrap">
          <div><span className="font-bold">Ref. No.: </span><span>{doc.referenceNo || "—"}</span></div>
          <div><span className="font-bold">Date: </span><span>{formatOfficialDate(doc.date)}</span></div>
        </div>
        <div className="border-b border-black pb-1.5 text-[12pt] font-bold text-[#065F46]">
          Subject: Official Appointment Letter
        </div>
        <table className="w-full border-collapse border border-gray-400 text-xs">
          <tbody>
            <tr className="border-b border-gray-300">
              <td className="w-1/2 px-3 py-1.5 border-r border-gray-300"><strong>Appointee:</strong> <span dir="auto">{doc.memberName || "—"}</span></td>
              <td className="w-1/2 px-3 py-1.5"><strong>Father&apos;s Name:</strong> <span dir="auto">{doc.fatherName || "—"}</span></td>
            </tr>
            <tr className="border-b border-gray-300">
              <td className="px-3 py-1.5 border-r border-gray-300"><strong>Designation:</strong> <span dir="auto">{doc.memberDesignation || "—"}</span></td>
              <td className="px-3 py-1.5"><strong>Department / Committee:</strong> <span dir="auto">{doc.departmentCommittee || "—"}</span></td>
            </tr>
            <tr>
              <td className="px-3 py-1.5 border-r border-gray-300"><strong>Effective Date:</strong> {formatOfficialDate(doc.effectiveDate)}</td>
              <td className="px-3 py-1.5"><strong>Mobile:</strong> <span dir="ltr">{doc.memberPhone || "—"}</span></td>
            </tr>
          </tbody>
        </table>
        <div className="rich-doc-content text-[11pt] leading-[1.2] text-justify" dangerouslySetInnerHTML={{ __html: doc.contentHtml || "<p></p>" }} />
        {doc.responsibilitiesText && <p className="text-xs" dir="auto"><strong>Responsibilities / Duties:</strong> {doc.responsibilitiesText}</p>}
        {doc.additionalTerms && <p className="text-xs" dir="auto"><strong>Additional Terms:</strong> {doc.additionalTerms}</p>}
        {(showPresident || showMember) && (
        <div className={`signature-block grid ${showPresident && showMember ? "grid-cols-2 gap-12" : "grid-cols-1 max-w-xs"} pt-6 text-[11pt] items-start`}>
          {showPresident && (
            <div className="space-y-1">
              <p className="font-bold uppercase text-[10pt] border-b border-black pb-1">President / Authorized Representative</p>
              <p className="pt-1"><strong>Name:</strong> {presidentName} ({presidentDesig})</p>
              <div className="flex items-end gap-2 pt-2">
                <span className="font-semibold pb-0.5">Signature:</span>
                <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                  {presidentSig && <SignatureImage src={presidentSig} alt={presidentName} maxHeightPx={64} maxWidthPx={200} scale={presidentProfile?.scale} align="center" />}
                </div>
              </div>
            </div>
          )}
          {showMember && (
            <div className="space-y-1">
              <p className="font-bold uppercase text-[10pt] border-b border-black pb-1">Appointed Member (Acceptance)</p>
              <p className="pt-1"><strong>Name:</strong> {memberName}</p>
              <div className="flex items-end gap-2 pt-2">
                <span className="font-semibold pb-0.5">Signature:</span>
                <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                  {memberSig && <SignatureImage src={memberSig} alt={memberName} maxHeightPx={64} maxWidthPx={200} scale={memberProfile?.scale} align="center" />}
                </div>
              </div>
            </div>
          )}
        </div>
        )}
      </div>
    );
  }

  // 8. MEMBERSHIP CONFIRMATION LETTER
  if (doc.templateId === "membership_confirmation") {
    const presidentProfile = findSignatoryByIdOrName(signatureProfiles, doc.presidentSignatoryId, doc.presidentName || "Komail Ali Khan");
    const presidentName = presidentProfile?.fullName || doc.presidentName || "Komail Ali Khan";
    const presidentDesig = presidentProfile?.designation || "President";
    const presidentSig = embedSigs && doc.usePresidentApprovalDigitalSignature !== false && presidentProfile?.isActive ? presidentProfile.imageDataUrl : null;

    return (
      <div className="doc-standard-body space-y-3.5 text-black bg-white text-[11pt]">
        <div className="meta-row flex items-center justify-between gap-4 border-b border-gray-400 pb-1.5 text-[10pt] whitespace-nowrap">
          <div><span className="font-bold">Ref. No.: </span><span>{doc.referenceNo || "—"}</span></div>
          <div><span className="font-bold">Date: </span><span>{formatOfficialDate(doc.date)}</span></div>
        </div>
        <div className="border-b border-black pb-1.5 text-[12pt] font-bold text-[#065F46]">
          Membership Confirmation Letter
        </div>
        <table className="w-full border-collapse border border-gray-400 text-xs">
          <tbody>
            <tr className="border-b border-gray-300">
              <td className="w-1/2 px-3 py-1.5 border-r border-gray-300"><strong>Member Name:</strong> <span dir="auto">{doc.memberName || "—"}</span></td>
              <td className="w-1/2 px-3 py-1.5"><strong>Father&apos;s Name:</strong> <span dir="auto">{doc.fatherName || "—"}</span></td>
            </tr>
            <tr className="border-b border-gray-300">
              <td className="px-3 py-1.5 border-r border-gray-300"><strong>Membership ID:</strong> {doc.membershipId || "—"}</td>
              <td className="px-3 py-1.5"><strong>Category:</strong> {doc.membershipCategory || "General Member"}</td>
            </tr>
            <tr className="border-b border-gray-300">
              <td className="px-3 py-1.5 border-r border-gray-300"><strong>Approval Date:</strong> {formatOfficialDate(doc.approvalDate)}</td>
              <td className="px-3 py-1.5"><strong>Effective Date:</strong> {formatOfficialDate(doc.effectiveDate)}</td>
            </tr>
            <tr>
              <td className="px-3 py-1.5 border-r border-gray-300"><strong>Mobile:</strong> <span dir="ltr">{doc.memberPhone || "—"}</span></td>
              <td className="px-3 py-1.5"><strong>Address:</strong> <span dir="auto">{doc.completeAddress || "—"}</span></td>
            </tr>
          </tbody>
        </table>
        <div className="rich-doc-content text-[11pt] leading-[1.2] text-justify" dangerouslySetInnerHTML={{ __html: doc.contentHtml || "<p></p>" }} />
        {doc.includePresidentApprovalSignature !== false && (
          <div className="signature-block grid grid-cols-1 max-w-xs pt-12 text-[11pt]">
            <div className="space-y-1">
              <p className="font-bold uppercase text-[10pt] border-b border-black pb-1">President / Authorized Representative</p>
              <p className="pt-1"><strong>Name:</strong> {presidentName} ({presidentDesig})</p>
              <div className="flex items-end gap-2 pt-2">
                <span className="font-semibold pb-0.5">Signature:</span>
                <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                  {presidentSig && <SignatureImage src={presidentSig} alt={presidentName} maxHeightPx={64} maxWidthPx={200} scale={presidentProfile?.scale} align="center" />}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 9. EXPERIENCE / APPRECIATION CERTIFICATE
  if (doc.templateId === "experience_certificate") {
    const presidentProfile = findSignatoryByIdOrName(signatureProfiles, doc.presidentSignatoryId, doc.presidentName || "Komail Ali Khan");
    const secondaryProfile = doc.secondarySignatoryId ? findSignatoryByIdOrName(signatureProfiles, doc.secondarySignatoryId) : undefined;
    const presidentName = presidentProfile?.fullName || doc.presidentName || "Komail Ali Khan";
    const presidentDesig = presidentProfile?.designation || "President";
    const presidentSig = embedSigs && doc.usePresidentApprovalDigitalSignature !== false && presidentProfile?.isActive ? presidentProfile.imageDataUrl : null;
    const secondarySig = embedSigs && doc.includeSecondarySignature && doc.useSecondaryDigitalSignature !== false && secondaryProfile?.isActive ? secondaryProfile.imageDataUrl : null;

    return (
      <div className="doc-standard-body space-y-4 text-black bg-white text-[11pt]">
        <div className="meta-row flex items-center justify-between gap-4 border-b border-gray-400 pb-1.5 text-[10pt] whitespace-nowrap">
          <div><strong>Ref. No.:</strong> {doc.referenceNo || "—"}</div>
          <div><strong>Date:</strong> {formatOfficialDate(doc.date)}</div>
        </div>
        <div className="text-center py-2 border-b border-black">
          <p className="text-lg font-bold uppercase tracking-wide text-[#065F46]">{doc.certificateType || "Experience Certificate"}</p>
        </div>
        <div className="rich-doc-content text-[11pt] leading-[1.3] text-center" dangerouslySetInnerHTML={{ __html: doc.contentHtml || "<p></p>" }} />
        <div className="grid grid-cols-2 gap-3 text-xs border-y border-gray-300 py-2">
          <div><strong>Recipient:</strong> <span dir="auto">{doc.memberName || "—"}</span></div>
          <div><strong>Father&apos;s Name:</strong> <span dir="auto">{doc.fatherName || "—"}</span></div>
          <div><strong>Designation / Role:</strong> <span dir="auto">{doc.memberDesignation || "—"}</span></div>
          <div><strong>Service Period:</strong> {doc.servicePeriod || "—"}</div>
        </div>
        {doc.serviceDescription && <p className="text-xs text-justify" dir="auto"><strong>Services:</strong> {doc.serviceDescription}</p>}
        {doc.additionalRemarks && <p className="text-xs" dir="auto"><strong>Remarks:</strong> {doc.additionalRemarks}</p>}
        <div className={`signature-block grid ${secondaryProfile && doc.includeSecondarySignature ? "grid-cols-2 gap-x-12 gap-y-6" : "grid-cols-1 max-w-xs"} pt-8 text-[11pt] text-black items-start`}>
          <div className="space-y-1">
            <p className="font-bold uppercase tracking-wider text-[10pt] text-black border-b border-black pb-1">
              {presidentDesig}
            </p>
            <p className="pt-1">
              <span className="font-semibold">Name: </span>
              <span>{presidentName}</span>
            </p>
            <div className="pt-2">
              <div className="flex items-end gap-2">
                <span className="font-semibold shrink-0 pb-0.5">Signature:</span>
                <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                  {presidentSig && <SignatureImage src={presidentSig} alt={presidentName} maxHeightPx={64} maxWidthPx={200} scale={presidentProfile?.scale} align="center" />}
                </div>
              </div>
            </div>
          </div>
          {secondaryProfile && doc.includeSecondarySignature && (
            <div className="space-y-1">
              <p className="font-bold uppercase tracking-wider text-[10pt] text-black border-b border-black pb-1">
                {secondaryProfile.designation || "Authorized Signatory"}
              </p>
              <p className="pt-1">
                <span className="font-semibold">Name: </span>
                <span>{secondaryProfile.fullName}</span>
              </p>
              <div className="pt-2">
                <div className="flex items-end gap-2">
                  <span className="font-semibold shrink-0 pb-0.5">Signature:</span>
                  <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                    {secondarySig && <SignatureImage src={secondarySig} alt={secondaryProfile.fullName} maxHeightPx={64} maxWidthPx={200} scale={secondaryProfile?.scale} align="center" />}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 10. MEETING ATTENDANCE SHEET
  if (doc.templateId === "meeting_attendance") {
    const rows = doc.attendanceRows || [];
    const presentCount = rows.filter((r) => r.status === "Present").length;
    const absentCount = rows.filter((r) => r.status === "Absent").length;
    const excusedCount = rows.filter((r) => r.status === "Excused").length;
    const lateCount = rows.filter((r) => r.status === "Late").length;

    const startTimeLabel = doc.meetingTime ? formatMeetingTime(doc.meetingTime) : "";
    const endTimeLabel = doc.meetingEndTime ? formatMeetingTime(doc.meetingEndTime) : "";
    const timeDisplay =
      startTimeLabel && endTimeLabel
        ? `${startTimeLabel.replace(/\s*PKT$/i, "")} – ${endTimeLabel}`
        : startTimeLabel || endTimeLabel || "—";

    const parseMinutes = (val?: string): number | null => {
      if (!val) return null;
      const m = /^(\d{1,2}):(\d{2})$/.exec(val.trim());
      if (!m) return null;
      const hh = Number(m[1]);
      const mm = Number(m[2]);
      return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59 ? hh * 60 + mm : null;
    };
    const startMins = parseMinutes(doc.meetingTime);
    const endMins = parseMinutes(doc.meetingEndTime);
    let durationLabel = "";
    if (startMins !== null && endMins !== null && endMins > startMins) {
      const diff = endMins - startMins;
      const hrs = Math.floor(diff / 60);
      const mins = diff % 60;
      durationLabel = [
        hrs > 0 ? `${hrs} hr${hrs > 1 ? "s" : ""}` : "",
        mins > 0 ? `${mins} min` : "",
      ]
        .filter(Boolean)
        .join(" ");
    }

    const hasContent =
      Boolean(doc.contentHtml) &&
      doc.contentHtml.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, "").trim() !== "";

    const preparedProfile = findSignatoryByIdOrName(
      signatureProfiles,
      doc.preparedBySignatoryId || "sig-danyal-siraj",
      doc.preparedBy || "Danyal Siraj"
    );
    const approvedProfile = findSignatoryByIdOrName(
      signatureProfiles,
      doc.approvedBySignatoryId || doc.presidentSignatoryId || "sig-komail-ali-khan",
      doc.approvedBy || doc.presidentName || "Komail Ali Khan"
    );
    const showPrepared = doc.includePreparedBy !== false;
    const showApproved = doc.includeApprovedBy !== false;
    const preparedName = preparedProfile?.fullName || doc.preparedBy || "Danyal Siraj";
    const preparedDesig = preparedProfile?.designation || "Information Secretary";
    const approvedName = approvedProfile?.fullName || doc.approvedBy || doc.presidentName || "Komail Ali Khan";
    const approvedDesig = approvedProfile?.designation || "President";
    const preparedSig =
      embedSigs && doc.usePreparedByDigitalSignature !== false && preparedProfile?.isActive
        ? preparedProfile.imageDataUrl
        : null;
    const useApprovedDigital =
      doc.useApprovedByDigitalSignature !== undefined
        ? doc.useApprovedByDigitalSignature
        : doc.usePresidentApprovalDigitalSignature !== false;
    const approvedSig =
      embedSigs && useApprovedDigital && approvedProfile?.isActive
        ? approvedProfile.imageDataUrl
        : null;

    return (
      <div className="doc-standard-body space-y-2.5 text-black bg-white text-[10.5pt]">
        <div className="meta-row flex items-center justify-between gap-4 border-b border-gray-400 pb-1 text-[10pt] whitespace-nowrap">
          <div><strong>Ref. No.:</strong> {doc.referenceNo || "—"}</div>
          <div><strong>Date:</strong> {formatOfficialDate(doc.date)}</div>
        </div>
        <div className="border-b border-black pb-1 text-[12pt] font-bold text-[#065F46]">
          Meeting Attendance Sheet
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs border border-gray-300 px-2.5 py-1.5">
          <div><strong>Venue / Platform:</strong> <span dir="auto">{doc.meetingLocation || "—"}</span></div>
          <div><strong>Type:</strong> {doc.meetingType || "General Meeting"}</div>
          <div><strong>Time:</strong> {timeDisplay}</div>
          <div><strong>Total Duration:</strong> {durationLabel || "—"}</div>
        </div>
        {hasContent && (
          <div
            className="rich-doc-content text-[10.5pt] leading-[1.25] text-justify"
            dangerouslySetInnerHTML={{ __html: doc.contentHtml }}
          />
        )}
        <table className="w-full border-collapse border border-black text-[11px] leading-tight">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-black px-2 py-[3px] text-center w-10">#</th>
              <th className="border border-black px-2 py-[3px] text-left">Member Name</th>
              <th className="border border-black px-2 py-[3px] text-left">Designation</th>
              <th className="border border-black px-2 py-[3px] text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={r.id}>
                <td className="border border-black px-2 py-[3px] text-center">{idx + 1}</td>
                <td className="border border-black px-2 py-[3px]" dir="auto">{r.name || "—"}</td>
                <td className="border border-black px-2 py-[3px]" dir="auto">{r.designation || "—"}</td>
                <td className="border border-black px-2 py-[3px] text-center">{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border border-gray-300 px-3 py-1 text-xs font-semibold whitespace-nowrap">
          <span className="inline-block mr-5 whitespace-nowrap">{`Total: ${rows.length}`}</span>
          <span className="inline-block mr-5 whitespace-nowrap">{`Present: ${presentCount}`}</span>
          <span className="inline-block mr-5 whitespace-nowrap">{`Absent: ${absentCount}`}</span>
          <span className="inline-block mr-5 whitespace-nowrap">{`Excused: ${excusedCount}`}</span>
          <span className="inline-block whitespace-nowrap">{`Late: ${lateCount}`}</span>
        </div>
        {(showPrepared || showApproved) && (
          <div className={`signature-block grid ${showPrepared && showApproved ? "grid-cols-2 gap-10" : "grid-cols-1 max-w-xs"} pt-3 text-[10.5pt] items-start`}>
            {showPrepared && (
              <div className="space-y-0.5">
                <p className="font-bold uppercase text-[9.5pt] border-b border-black pb-0.5">Prepared By</p>
                <p className="pt-0.5 text-[10pt]"><strong>{preparedName}</strong> ({preparedDesig})</p>
                <div className="flex items-end gap-2 pt-1">
                  <span className="font-semibold text-xs pb-0.5 whitespace-nowrap">Signature:</span>
                  <div className="flex-1 min-w-[130px] max-w-[200px] border-b border-black pb-1 min-h-[58px] flex items-end justify-center">
                    {preparedSig && <SignatureImage src={preparedSig} alt={preparedName} maxHeightPx={52} maxWidthPx={170} scale={preparedProfile?.scale} align="center" />}
                  </div>
                </div>
              </div>
            )}
            {showApproved && (
              <div className="space-y-0.5">
                <p className="font-bold uppercase text-[9.5pt] border-b border-black pb-0.5">Approved By</p>
                <p className="pt-0.5 text-[10pt]"><strong>{approvedName}</strong> ({approvedDesig})</p>
                <div className="flex items-end gap-2 pt-1">
                  <span className="font-semibold text-xs pb-0.5 whitespace-nowrap">Signature:</span>
                  <div className="flex-1 min-w-[130px] max-w-[200px] border-b border-black pb-1 min-h-[58px] flex items-end justify-center">
                    {approvedSig && <SignatureImage src={approvedSig} alt={approvedName} maxHeightPx={52} maxWidthPx={170} scale={approvedProfile?.scale} align="center" />}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // 11. WARNING / NOTICE LETTER
  if (doc.templateId === "warning_notice") {
    const presidentProfile = findSignatoryByIdOrName(signatureProfiles, doc.presidentSignatoryId, doc.presidentName || "Komail Ali Khan");
    const presidentSig = embedSigs && doc.usePresidentApprovalDigitalSignature !== false && presidentProfile?.isActive ? presidentProfile.imageDataUrl : null;

    return (
      <div className="doc-standard-body space-y-3.5 text-black bg-white text-[11pt]">
        <div className="meta-row flex items-center justify-between gap-4 border-b border-gray-400 pb-1.5 text-[10pt] whitespace-nowrap">
          <div><strong>Ref. No.:</strong> {doc.referenceNo || "—"}</div>
          <div><strong>Date:</strong> {formatOfficialDate(doc.date)}</div>
        </div>
        <div className="border-b border-black pb-1.5 text-[12pt] font-bold text-[#065F46]">
          Subject: {doc.subject || `${doc.noticeType || "Official Notice"}`}
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs border border-gray-300 p-2">
          <div><strong>Recipient:</strong> <span dir="auto">{doc.memberName || "—"}</span></div>
          <div><strong>Designation:</strong> <span dir="auto">{doc.recipientDesignation || doc.memberDesignation || "—"}</span></div>
          <div><strong>Notice Type:</strong> {doc.noticeType || "General Notice"}</div>
          <div><strong>Response Deadline:</strong> {doc.responseDeadline ? formatOfficialDate(doc.responseDeadline) : "As advised"}</div>
        </div>
        <div className="rich-doc-content text-[11pt] leading-[1.2] text-justify" dangerouslySetInnerHTML={{ __html: doc.contentHtml || "<p></p>" }} />
        {doc.noticeReason && <p className="text-xs" dir="auto"><strong>Reason / Context:</strong> {doc.noticeReason}</p>}
        {doc.requiredAction && <p className="text-xs" dir="auto"><strong>Required Action:</strong> {doc.requiredAction}</p>}
        {doc.additionalRemarks && <p className="text-xs" dir="auto"><strong>Additional Remarks:</strong> {doc.additionalRemarks}</p>}
        {doc.includePresidentApprovalSignature !== false && (
          <div className="signature-block grid grid-cols-1 max-w-xs pt-14 text-[11pt]">
            <div className="space-y-1">
              <p className="font-bold uppercase text-[10pt] border-b border-black pb-1">Authorized Signatory</p>
              <p className="pt-1">{presidentProfile?.fullName || doc.presidentName || "Komail Ali Khan"}</p>
              <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                {presidentSig && <SignatureImage src={presidentSig} alt="Authorized Signature" maxHeightPx={64} maxWidthPx={200} scale={presidentProfile?.scale} align="center" />}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 12. DONATION ACKNOWLEDGEMENT RECEIPT
  if (doc.templateId === "donation_receipt") {
    const financeProfile =
      (doc.secondarySignatoryId ? findSignatoryByIdOrName(signatureProfiles, doc.secondarySignatoryId) : undefined) ||
      signatureProfiles.find((p) => p.isActive && /finance/i.test(p.designation || ""));
    const presidentProfile = findSignatoryByIdOrName(signatureProfiles, doc.presidentSignatoryId, doc.presidentName || "Komail Ali Khan");

    const showFinance = doc.includeSecondarySignature !== false;
    const showPresident = doc.includePresidentApprovalSignature !== false;

    const financeSig =
      embedSigs && doc.useSecondaryDigitalSignature !== false && financeProfile?.isActive
        ? financeProfile.imageDataUrl
        : null;
    const presidentSig =
      embedSigs && doc.usePresidentApprovalDigitalSignature !== false && presidentProfile?.isActive
        ? presidentProfile.imageDataUrl
        : null;

    return (
      <div className="doc-standard-body space-y-3.5 text-black bg-white text-[11pt]">
        <div className="meta-row flex items-center justify-between gap-4 border-b border-gray-400 pb-1.5 text-[10pt] whitespace-nowrap">
          <div><strong>Receipt Ref.:</strong> {doc.referenceNo || "—"}</div>
          <div><strong>Date:</strong> {formatOfficialDate(doc.date)}</div>
        </div>
        <div className="border-b border-black pb-1.5 text-[12pt] font-bold text-[#065F46]">
          Donation Acknowledgement Receipt
        </div>
        <table className="w-full border-collapse border border-gray-400 text-xs">
          <tbody>
            <tr className="border-b border-gray-300">
              <td className="w-1/2 px-3 py-1.5 border-r border-gray-300"><strong>Donor Name:</strong> <span dir="auto">{doc.donorName || "—"}</span></td>
              <td className="w-1/2 px-3 py-1.5"><strong>Mobile:</strong> <span dir="ltr">{doc.memberPhone || "—"}</span></td>
            </tr>
            <tr className="border-b border-gray-300">
              <td className="px-3 py-1.5 border-r border-gray-300"><strong>Amount:</strong> {doc.donationAmount || "—"}</td>
              <td className="px-3 py-1.5"><strong>Payment Method:</strong> {doc.paymentMethod || "Bank Transfer"}</td>
            </tr>
            <tr className="border-b border-gray-300">
              <td colSpan={2} className="px-3 py-1.5"><strong>Amount in Words:</strong> {doc.amountInWords || "—"}</td>
            </tr>
            <tr>
              <td className="px-3 py-1.5 border-r border-gray-300"><strong>Transaction Ref.:</strong> {doc.transactionRef || "—"}</td>
              <td className="px-3 py-1.5"><strong>Purpose:</strong> {doc.donationPurpose || "General Welfare"}</td>
            </tr>
          </tbody>
        </table>
        <div className="rich-doc-content text-[11.5pt] leading-[1.65] text-left pt-2" dangerouslySetInnerHTML={{ __html: doc.contentHtml || "<p></p>" }} />
        {(showFinance || showPresident) && (
          <div className={`signature-block grid ${showFinance && showPresident ? "grid-cols-2 gap-12" : "grid-cols-1 max-w-xs"} pt-24 text-[11pt] items-start`}>
            {showFinance && (
              <div className="space-y-1">
                <p className="font-bold uppercase text-[10pt] border-b border-black pb-1">Finance Officer</p>
                <p className="pt-1 font-medium">{financeProfile?.fullName || "Finance Officer"}</p>
                <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                  {financeSig && <SignatureImage src={financeSig} alt="Finance Officer Signature" maxHeightPx={64} maxWidthPx={200} scale={financeProfile?.scale} align="center" />}
                </div>
              </div>
            )}
            {showPresident && (
              <div className="space-y-1">
                <p className="font-bold uppercase text-[10pt] border-b border-black pb-1">President</p>
                <p className="pt-1 font-medium">{presidentProfile?.fullName || doc.presidentName || "Komail Ali Khan"}</p>
                <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                  {presidentSig && <SignatureImage src={presidentSig} alt="President Signature" maxHeightPx={64} maxWidthPx={200} scale={presidentProfile?.scale} align="center" />}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // 13. VOLUNTEER CERTIFICATE
  if (doc.templateId === "volunteer_certificate") {
    const presidentProfile = findSignatoryByIdOrName(signatureProfiles, doc.presidentSignatoryId, doc.presidentName || "Komail Ali Khan");
    const secondaryProfile = doc.secondarySignatoryId ? findSignatoryByIdOrName(signatureProfiles, doc.secondarySignatoryId) : undefined;
    const presidentName = presidentProfile?.fullName || doc.presidentName || "Komail Ali Khan";
    const presidentDesig = presidentProfile?.designation || "President";
    const presidentSig = embedSigs && doc.usePresidentApprovalDigitalSignature !== false && presidentProfile?.isActive ? presidentProfile.imageDataUrl : null;
    const secondarySig = embedSigs && doc.includeSecondarySignature && doc.useSecondaryDigitalSignature !== false && secondaryProfile?.isActive ? secondaryProfile.imageDataUrl : null;

    return (
      <div className="doc-standard-body space-y-4 text-black bg-white text-[11pt]">
        <div className="meta-row flex items-center justify-between gap-4 border-b border-gray-400 pb-1.5 text-[10pt] whitespace-nowrap">
          <div><strong>Ref. No.:</strong> {doc.referenceNo || "—"}</div>
          <div><strong>Date:</strong> {formatOfficialDate(doc.date)}</div>
        </div>
        <div className="text-center py-2 border-b border-black">
          <p className="text-lg font-bold uppercase tracking-wide text-[#065F46]">Volunteer Certificate</p>
        </div>
        <div className="rich-doc-content text-[11pt] leading-[1.3] text-center" dangerouslySetInnerHTML={{ __html: doc.contentHtml || "<p></p>" }} />
        <div className="grid grid-cols-2 gap-3 text-xs border-y border-gray-300 py-2">
          <div><strong>Volunteer:</strong> <span dir="auto">{doc.memberName || "—"}</span></div>
          <div><strong>Father&apos;s Name:</strong> <span dir="auto">{doc.fatherName || "—"}</span></div>
          <div><strong>Volunteer Role:</strong> <span dir="auto">{doc.volunteerRole || "—"}</span></div>
          <div><strong>Service Period:</strong> {doc.servicePeriod || "—"}</div>
          <div><strong>Mobile:</strong> <span dir="ltr">{doc.memberPhone || "—"}</span></div>
          <div><strong>Initiative:</strong> <span dir="auto">{doc.activityInitiative || "—"}</span></div>
        </div>
        {doc.contributionSummary && <p className="text-xs text-justify" dir="auto"><strong>Contribution:</strong> {doc.contributionSummary}</p>}
        {doc.additionalRemarks && <p className="text-xs" dir="auto"><strong>Remarks:</strong> {doc.additionalRemarks}</p>}
        <div className={`signature-block grid ${secondaryProfile && doc.includeSecondarySignature ? "grid-cols-2 gap-x-12 gap-y-6" : "grid-cols-1 max-w-xs"} pt-12 text-[11pt] text-black items-start`}>
          <div className="space-y-1">
            <p className="font-bold uppercase tracking-wider text-[10pt] text-black border-b border-black pb-1">
              {presidentDesig}
            </p>
            <p className="pt-1">
              <span className="font-semibold">Name: </span>
              <span>{presidentName}</span>
            </p>
            <div className="pt-2">
              <div className="flex items-end gap-2">
                <span className="font-semibold shrink-0 pb-0.5">Signature:</span>
                <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                  {presidentSig && <SignatureImage src={presidentSig} alt={presidentName} maxHeightPx={64} maxWidthPx={200} scale={presidentProfile?.scale} align="center" />}
                </div>
              </div>
            </div>
          </div>
          {secondaryProfile && doc.includeSecondarySignature && (
            <div className="space-y-1">
              <p className="font-bold uppercase tracking-wider text-[10pt] text-black border-b border-black pb-1">
                {secondaryProfile.designation || "Authorized Signatory"}
              </p>
              <p className="pt-1">
                <span className="font-semibold">Name: </span>
                <span>{secondaryProfile.fullName}</span>
              </p>
              <div className="pt-2">
                <div className="flex items-end gap-2">
                  <span className="font-semibold shrink-0 pb-0.5">Signature:</span>
                  <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                    {secondarySig && <SignatureImage src={secondarySig} alt={secondaryProfile.fullName} maxHeightPx={64} maxWidthPx={200} scale={secondaryProfile?.scale} align="center" />}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 3. OFFICIAL NOTES (Multi-Page A4, Per-Signatory Independent Controls & Corrected Positioning)
  const showPrepared = doc.includePreparedBy !== false;
  const showApproved = doc.includeApprovedBy !== false;
  const formattedDate = formatOfficialDate(doc.date);

  const usePreparedSig = embedSigs && doc.usePreparedByDigitalSignature !== false;
  const useApprovedSig = embedSigs && doc.useApprovedByDigitalSignature !== false;

  const preparedProfile = findSignatoryByIdOrName(
    signatureProfiles,
    doc.preparedBySignatoryId,
    doc.preparedBy || "Danyal Siraj"
  );
  const approvedProfile = findSignatoryByIdOrName(
    signatureProfiles,
    doc.approvedBySignatoryId,
    doc.approvedBy || "Komail Ali Khan"
  );

  const preparedName = preparedProfile?.fullName || doc.preparedBy || "Danyal Siraj";
  const preparedDesig = preparedProfile?.designation || doc.designation || "Information Secretary";
  const approvedName = approvedProfile?.fullName || doc.approvedBy || "Komail Ali Khan";
  const approvedDesig = approvedProfile?.designation || "President";

  const preparedSig =
    usePreparedSig && preparedProfile?.isActive ? preparedProfile.imageDataUrl : null;
  const approvedSig =
    useApprovedSig && approvedProfile?.isActive ? approvedProfile.imageDataUrl : null;

  const officialExtraSignatories = (doc.extraSignatoryIds || [])
    .map((id) => signatureProfiles.find((p) => p.id === id))
    .filter((p): p is SignatureProfile => Boolean(p));

  const totalOfficialSigs =
    (showPrepared ? 1 : 0) + (showApproved ? 1 : 0) + officialExtraSignatories.length;

  return (
    <div className="doc-standard-body space-y-4 text-black bg-white text-[11pt]">
      {/* A. Reference Number & Date */}
      <div className="meta-row flex items-center justify-between gap-4 border-b border-gray-400 pb-1.5 text-[10pt] whitespace-nowrap text-black">
        <div>
          <span className="font-bold">Ref. No.: </span>
          <span>{doc.referenceNo || "—"}</span>
        </div>
        <div>
          <span className="font-bold">Date: </span>
          <span>{formattedDate}</span>
        </div>
      </div>

      {/* B. Subject */}
      <div className="border-b border-black pb-1.5 text-[12pt] text-black leading-snug" dir="auto">
        <span className="font-bold uppercase tracking-wide text-black mr-1.5">
          Subject:
        </span>
        <span className={`font-bold text-black ${hasUrdu(doc.subject || "") ? "urdu-text text-[14pt]" : ""}`}>
          {doc.subject || doc.title || "—"}
        </span>
      </div>

      {/* C. Main Official Content */}
      <div
        className="rich-doc-content text-[11pt] text-black leading-[1.15] text-justify min-h-[200px]"
        dangerouslySetInnerHTML={{ __html: doc.contentHtml || "<p></p>" }}
      />

      {/* D. Signature / Approval Section (Balanced 2-Column, Signature Directly Above Its Line) */}
      {totalOfficialSigs > 0 && (
        <div
          className={`signature-block grid ${totalOfficialSigs > 1 ? "grid-cols-2 gap-x-12 gap-y-8" : "grid-cols-1 max-w-xs"} pt-8 text-[11pt] text-black items-start`}
        >
          {showPrepared && (
            <div className="space-y-1">
              <p className="font-bold uppercase tracking-wider text-[10pt] text-black border-b border-black pb-1">
                Prepared By
              </p>
              <p className="pt-1">
                <span className="font-semibold">Name: </span>
                <span>{preparedName}</span>
              </p>
              <p>
                <span className="font-semibold">Designation: </span>
                <span>{preparedDesig}</span>
              </p>
              <div className="pt-2">
                <div className="flex items-end gap-2">
                  <span className="font-semibold shrink-0 pb-0.5">Signature:</span>
                  <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                    {preparedSig && (
                      <SignatureImage
                        src={preparedSig}
                        alt={`${preparedName} Signature`}
                        maxHeightPx={60}
                        maxWidthPx={180}
                        scale={preparedProfile?.scale}
                        align="center"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {showApproved && (
            <div className="space-y-1">
              <p className="font-bold uppercase tracking-wider text-[10pt] text-black border-b border-black pb-1">
                Approved By
              </p>
              <p className="pt-1">
                <span className="font-semibold">Name: </span>
                <span>{approvedName}</span>
              </p>
              <p>
                <span className="font-semibold">Designation: </span>
                <span>{approvedDesig}</span>
              </p>
              <div className="pt-2">
                <div className="flex items-end gap-2">
                  <span className="font-semibold shrink-0 pb-0.5">Signature:</span>
                  <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                    {approvedSig && (
                      <SignatureImage
                        src={approvedSig}
                        alt={`${approvedName} Signature`}
                        maxHeightPx={60}
                        maxWidthPx={180}
                        scale={approvedProfile?.scale}
                        align="center"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
          {officialExtraSignatories.map((extra) => {
            const useExtraSig = embedSigs && doc.extraSignatoryDigitalMap?.[extra.id] !== false;
            const extraSigImg = useExtraSig && extra.isActive ? extra.imageDataUrl : null;
            return (
              <div key={extra.id} className="space-y-1 border-t border-black pt-2">
                <p className="pt-1">
                  <span className="font-semibold">Name: </span>
                  <span>{extra.fullName}</span>
                </p>
                {extra.designation && (
                  <p>
                    <span className="font-semibold">Designation: </span>
                    <span>{extra.designation}</span>
                  </p>
                )}
                <div className="pt-2">
                  <div className="flex items-end gap-2">
                    <span className="font-semibold shrink-0 pb-0.5">Signature:</span>
                    <div className="w-60 border-b border-black pb-1 min-h-[84px] flex items-end justify-center">
                      {extraSigImg && (
                        <SignatureImage
                          src={extraSigImg}
                          alt={`${extra.fullName} Signature`}
                          maxHeightPx={64}
                          maxWidthPx={200}
                          scale={extra.scale}
                          align="center"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

























