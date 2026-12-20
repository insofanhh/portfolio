"use client";
import { useI18n } from "@/components/i18n-provider";
import { Plus, Trash2 } from "lucide-react";
import { Field } from "@/components/editor-field";
import { biographyFields, educationDetails, type EducationDetail, type Biography, type BiographyField } from "@/lib/profile";
export function BiographyFields({ value, onChange }: {
    value: Biography;
    onChange: (next: Biography) => void;
}) {
    const { t, locale } = useI18n();
    const field = (key: BiographyField | EducationDetail, text: string) => onChange({ ...value, [key]: text });
    return <>
  <p className="field-help biography-editor-note">{t("Mọi mục đều không bắt buộc. Mục để trống sẽ được ẩn. Khi bật hiển thị, sơ yếu lý lịch được chia sẻ cùng portfolio trong link HR mới.")}</p>
  <div className="editor-grid">{biographyFields.slice(0, 8).map(([key, label]) => <Field key={key} label={label} type={key === "phone" ? "tel" : "text"} value={value[key]} onChange={text => field(key, text)}/>)}</div>
  <div className="editor-grid">{educationDetails.map(([key, label]) => <Field key={key} label={label} value={value[key] ?? ""} onChange={text => field(key, text)}/>)}</div>
  <h3 className="biography-editor-heading">{t("Chứng chỉ")}</h3>
  {(value.certificates ?? []).map((certificate, index) => <div className="editor-item" key={index}>
   <div className="item-heading"><b>{t("Chứng chỉ ")}{index + 1}</b><button type="button" aria-label={t("Xóa chứng chỉ ") + (index + 1)} onClick={() => onChange({ ...value, certificates: value.certificates?.filter((_, i) => i !== index) })}><Trash2 size={16}/></button></div>
   <div className="editor-grid">{([["name", t("Tên chứng chỉ")], ["issuer", t("Đơn vị cấp")], ["date", t("Thời gian cấp")], ["url", t("Link minh chứng")]] as const).map(([key, label]) => <Field key={key} label={label} type={key === "url" ? "url" : "text"} value={certificate[key]} onChange={text => onChange({ ...value, certificates: value.certificates?.map((row, i) => i === index ? { ...row, [key]: text } : row) })}/>)}</div>
  </div>)}
  <button className="btn subtle add-item" type="button" disabled={(value.certificates?.length ?? 0) >= 12} onClick={() => onChange({ ...value, certificates: [...(value.certificates ?? []), { name: "", issuer: "", date: "", url: "" }] })}><Plus size={16}/>{t("Thêm chứng chỉ")}</button>
  {biographyFields.slice(8).map(([key, label]) => <Field key={key} label={label} multiline={key !== "maritalStatus"} value={value[key]} onChange={text => field(key, text)}/>)}
  <h3 className="biography-editor-heading">{t("Thành viên gia đình")}</h3>
  {value.family.map((member, index) => <div className="editor-item" key={index}>
   <div className="item-heading"><b>{t("Thành viên ")}{index + 1}</b><button type="button" aria-label={t("Xóa thành viên ") + (index + 1)} onClick={() => onChange({ ...value, family: value.family.filter((_, i) => i !== index) })}><Trash2 size={16}/></button></div>
   <div className="editor-grid">{([["name", t("Họ và tên")], ["relationship", t("Mối quan hệ")], ["birthYear", t("Năm sinh")], ["occupation", t("Nghề nghiệp")], ["education", t("Học vấn")], ["notes", t("Thông tin thêm")]] as const).map(([key, label]) => <Field key={key} label={label} value={member[key] ?? ""} multiline={key === "notes"} onChange={text => onChange({ ...value, family: value.family.map((row, i) => i === index ? { ...row, [key]: text } : row) })}/>)}</div>
  </div>)}
  <button className="btn subtle add-item" type="button" disabled={value.family.length >= 12} onClick={() => onChange({ ...value, family: [...value.family, { name: "", relationship: "", birthYear: "", occupation: "", education: "", notes: "" }] })}><Plus size={16}/>{t("Thêm thành viên")}</button>
  <h3 className="biography-editor-heading">{t("Thông tin tùy chỉnh")}</h3>
  {value.customFields.map((row, index) => <div className="editor-item" key={index}>
   <div className="item-heading"><b>{t("Mục ")}{index + 1}</b><button type="button" aria-label={t("Xóa mục tùy chỉnh ") + (index + 1)} onClick={() => onChange({ ...value, customFields: value.customFields.filter((_, i) => i !== index) })}><Trash2 size={16}/></button></div>
   <Field label={t("Tên mục")} value={row.label} onChange={text => onChange({ ...value, customFields: value.customFields.map((item, i) => i === index ? { ...item, label: text } : item) })}/>
   <Field label={t("Nội dung")} multiline value={row.value} onChange={text => onChange({ ...value, customFields: value.customFields.map((item, i) => i === index ? { ...item, value: text } : item) })}/>
  </div>)}
  <button className="btn subtle add-item" type="button" disabled={value.customFields.length >= 12} onClick={() => onChange({ ...value, customFields: [...value.customFields, { label: "", value: "" }] })}><Plus size={16}/>{t("Thêm thông tin")}</button>
 </>;
}
