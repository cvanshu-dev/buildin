"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Role = "BRAND" | "CREATOR";
const industries = ["Fashion & Apparel","Beauty & Personal Care","Technology","Food & Beverage","Health & Wellness","Travel & Hospitality","Home & Lifestyle","Education","Entertainment","Automotive","Finance","E-commerce","Sports & Fitness","Other"];
const categories = ["Fashion","Beauty","Lifestyle","Travel","Food","Technology","Gaming","Fitness","Health","Education","Parenting","Finance","Automotive","Entertainment","Photography","Comedy","Art & Design"];
const specialties = ["UGC","Influencer Marketing","Product Reviews","Unboxing","Modeling","Photography","Videography","Reels & Shorts","Tutorials","Lifestyle Content","Travel Content","Food Styling","Fitness Content","Beauty Content","Voiceover","Live Streaming","Event Coverage"];
const cities = ["Lucknow","Delhi","Mumbai","Bengaluru","Hyderabad","Chennai","Kolkata","Pune","Ahmedabad","Jaipur","Chandigarh","Noida","Gurugram","Indore","Bhopal","Patna","Varanasi","Kanpur"];
const states = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Delhi"];
const inputClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-900 focus:ring-4 focus:ring-slate-900/5";
const labelClass = "block text-sm font-semibold text-slate-700";

function MultiSelectDropdown({ title, items, selected, onChange }: { title: string; items: string[]; selected: string[]; onChange: (value: string[]) => void }) {
 const [open,setOpen] = useState(false);
 const [query,setQuery] = useState("");
 const filtered = items.filter(item => item.toLowerCase().includes(query.toLowerCase()));
 const toggle = (item:string) => onChange(selected.includes(item) ? selected.filter(value=>value!==item) : [...selected,item]);
 return <fieldset className="space-y-3">
  <div className="flex items-center justify-between gap-3"><div><legend className="text-sm font-semibold text-slate-900">{title}</legend><p className="mt-1 text-xs text-slate-500">Select all that apply. You can change these later.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{selected.length} selected</span></div>
  <div className="relative">
   <button type="button" aria-expanded={open} onClick={()=>setOpen(value=>!value)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left text-sm shadow-sm transition hover:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-900/5"><span className={selected.length?"font-medium text-slate-900":"text-slate-400"}>{selected.length ? selected.slice(0,2).join(", ")+(selected.length>2?" +"+(selected.length-2)+" more":"") : "Choose "+title.toLowerCase()}</span><span className="text-xs font-semibold text-slate-700">{open?"Close options":"View options"} <span className={"ml-1 inline-block transition-transform "+(open?"rotate-180":"")}>⌄</span></span></button>
   {open && <div className="absolute z-30 mt-2 w-full rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl"><input autoFocus value={query} onChange={event=>setQuery(event.target.value)} placeholder={"Search "+title.toLowerCase()} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-900"/><div className="mt-2 max-h-52 overflow-y-auto">{filtered.map(item=><button key={item} type="button" onClick={()=>toggle(item)} aria-pressed={selected.includes(item)} className={"flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm "+(selected.includes(item)?"bg-slate-900 font-medium text-white":"text-slate-700 hover:bg-slate-50")}><span>{item}</span><span>{selected.includes(item)?"✓":"＋"}</span></button>)}{!filtered.length&&<p className="p-4 text-center text-sm text-slate-500">No matches found.</p>}</div><div className="mt-2 flex justify-between border-t border-slate-100 pt-2"><button type="button" onClick={()=>onChange([])} className="text-xs text-slate-500 hover:text-red-600">Clear all</button><button type="button" onClick={()=>{setOpen(false);setQuery("");}} className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">Done</button></div></div>}
  </div>
  {selected.length>0&&<div className="flex flex-wrap gap-2">{selected.map(item=><span key={item} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">{item}<button type="button" aria-label={"Remove "+item} onClick={()=>toggle(item)} className="ml-1 text-slate-500 hover:text-red-600">×</button></span>)}</div>}
 </fieldset>;
}

export function OnboardingForm() {
 const [role,setRole] = useState<Role>("BRAND");
 const [step,setStep] = useState(0);
 const [error,setError] = useState("");
 const [loading,setLoading] = useState(false);
 const [pin,setPin] = useState("");
 const [pinLoading,setPinLoading] = useState(false);
 const [cats,setCats] = useState<string[]>([]);
 const [specs,setSpecs] = useState<string[]>([]);
 const [v,setV] = useState({brandName:"",website:"",industry:"",description:"",displayName:"",bio:"",city:"",state:"",address:"",contactName:"",contactEmail:"",phone:"",gstin:"",languages:""});
 const router = useRouter();
 const set = (key:keyof typeof v,value:string) => setV(previous=>({...previous,[key]:value}));
 const total = 3;
 const progress = ((step+1)/total)*100;
 async function pinChange(raw:string) {
  const code=raw.replace(/\\D/g,"").slice(0,6); setPin(code); if(code.length!==6)return;
  setPinLoading(true);
  try { const response=await fetch("https://api.postalpincode.in/pincode/"+code); const data=await response.json(); const office=data?.[0]?.PostOffice?.[0]; if(office){set("city",office.District||office.Block||"");set("state",office.State||"");setError("");}else setError("PIN code not found. You can enter your city and state manually."); }
  catch { setError("PIN lookup is unavailable. Enter your location manually."); }
  finally { setPinLoading(false); }
 }
 const field=(key:keyof typeof v,title:string,placeholder:string,required=false,type="text")=><label className={labelClass}>{title}{required?" *":""}<input required={required} type={type} className={inputClass} placeholder={placeholder} value={v[key]} onChange={event=>set(key,event.target.value)}/></label>;
 const location=<div className="space-y-4">
  <label className={labelClass}>PIN code <span className="font-normal text-slate-400">· Optional</span><input inputMode="numeric" maxLength={6} className={inputClass} placeholder="Enter 6-digit PIN code" value={pin} onChange={event=>void pinChange(event.target.value)}/><span className="mt-1 block text-xs font-normal text-slate-500">{pinLoading?"Finding your location…":"We’ll use this to fill your city and state automatically."}</span></label>
  <datalist id="buildin-cities">{cities.map(city=><option key={city} value={city}/>)}</datalist><datalist id="buildin-states">{states.map(state=><option key={state} value={state}/>)}</datalist>
  <div className="grid gap-4 sm:grid-cols-2"><label className={labelClass}>City<input list="buildin-cities" className={inputClass} placeholder="Start typing your city" value={v.city} onChange={event=>set("city",event.target.value)}/></label><label className={labelClass}>State *<input required list="buildin-states" className={inputClass} placeholder="Select your state" value={v.state} onChange={event=>set("state",event.target.value)}/></label></div>
 </div>;
 function validateStep() {
  if(step===0) {
   if(role==="BRAND"&&(!v.brandName.trim()||!v.industry))return "Add your brand name and choose an industry to continue.";
   if(role==="CREATOR"&&!v.displayName.trim())return "Add a creator display name to continue.";
  }
  if(step===2) {
   if(role==="BRAND"&&(!v.contactName.trim()||!v.phone.trim()))return "Contact person and phone number are required.";
   if(role==="CREATOR"&&!v.phone.trim())return "Add a contact number to continue.";
   if(!v.state.trim())return "Please select your state.";
  }
  return "";
 }
 function next() { const message=validateStep(); if(message){setError(message);return;} setError("");setStep(value=>Math.min(total-1,value+1)); }
 async function submit() {
  const message=validateStep();if(message){setError(message);return;}
  setLoading(true);setError("");
  const payload=role==="BRAND"?{role,brandName:v.brandName,website:v.website,industry:v.industry,description:v.description,city:v.city,state:v.state,address:v.address,contactName:v.contactName,contactEmail:v.contactEmail,phone:v.phone,gstin:v.gstin}:{role,displayName:v.displayName,bio:v.bio,city:v.city,state:v.state,categories:cats,specialties:specs,languages:v.languages.split(",").map(item=>item.trim()).filter(Boolean),phone:v.phone};
  try { const response=await fetch("/api/onboarding",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to save your details.");router.replace(data.redirectTo);router.refresh(); }
  catch(exception){setError(exception instanceof Error?exception.message:"Something went wrong. Please try again.");}
  finally{setLoading(false);}
 }
 const headings=role==="BRAND"?[{eyebrow:"YOUR BUSINESS",title:"Tell us about your brand",description:"A few details help us connect you with the right creators."},{eyebrow:"WHERE YOU’RE BASED",title:"Where is your business?",description:"Set your location so creators can discover relevant opportunities."},{eyebrow:"YOUR POINT OF CONTACT",title:"Who should we reach out to?",description:"Add the person who will manage creator partnerships."}]:[{eyebrow:"YOUR CREATOR PROFILE",title:"Let’s introduce you",description:"Give brands a clear first impression of who you are."},{eyebrow:"YOUR CONTENT",title:"What do you create?",description:"Choose the topics and formats that best represent your work."},{eyebrow:"YOUR DETAILS",title:"Where can we reach you?",description:"Your contact number stays private from brands."}];
 const current=headings[step];
 return <main className="relative mx-auto flex min-h-[720px] w-full items-center justify-center overflow-hidden rounded-[28px] bg-[#07100f] px-4 py-10 sm:px-8">
  <div className="pointer-events-none absolute -left-40 top-10 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl"/><div className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl"/>
  <div className="absolute left-6 top-6 flex items-center gap-2 text-white sm:left-10 sm:top-8"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-sm font-black text-slate-950">b</span><span className="text-lg font-semibold tracking-tight">buildin</span></div>
  <div className="relative z-10 w-full max-w-[620px] pt-10">
   <div className="mb-7 text-center text-white"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">{current.eyebrow} · STEP {step+1} OF {total}</p><h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{current.title}</h1><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-400 sm:text-base">{current.description}</p></div>
   <div className="mb-4 flex items-center justify-between text-xs font-medium text-slate-400"><span>{role==="BRAND"?"Brand setup":"Creator setup"}</span><span>{Math.round(progress)}% complete</span></div><div className="mb-6 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald-400 transition-all duration-300" style={{width:progress+"%"}}/></div>
   <section className="rounded-[26px] bg-white p-5 shadow-2xl shadow-black/30 sm:p-8">
    {step===0&&<div className="space-y-5">
     <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">{([{value:"BRAND",title:"I’m a brand",sub:"Work with creators"},{value:"CREATOR",title:"I’m a creator",sub:"Grow with brands"}] as const).map(option=><button key={option.value} type="button" onClick={()=>{setRole(option.value);setError("");}} className={"rounded-xl px-3 py-3 text-left transition "+(role===option.value?"bg-[#0b1514] text-white shadow-md":"text-slate-600 hover:bg-white")}><span className="block text-sm font-semibold">{option.title}</span><span className={"mt-1 block text-xs "+(role===option.value?"text-slate-300":"text-slate-500")}>{option.sub}</span></button>)}</div>
     {role==="BRAND"?<div className="space-y-4">{field("brandName","Brand or company name","e.g. Northstar Studio",true)}<label className={labelClass}>Industry *<select required className={inputClass} value={v.industry} onChange={event=>set("industry",event.target.value)}><option value="">Choose your industry</option>{industries.map(item=><option key={item} value={item}>{item}</option>)}</select></label>{field("website","Website","https://yourbrand.com",false,"url")}<label className={labelClass}>A little about your brand <span className="font-normal text-slate-400">· Optional</span><textarea rows={3} className={inputClass} placeholder="What do you make, sell or stand for?" value={v.description} onChange={event=>set("description",event.target.value)}/></label></div>
      :<div className="space-y-4">{field("displayName","Creator or channel name","How brands will see you",true)}<label className={labelClass}>Your introduction <span className="font-normal text-slate-400">· Optional</span><textarea rows={4} className={inputClass} placeholder="What do you create? What makes your content yours?" value={v.bio} onChange={event=>set("bio",event.target.value)}/></label></div>}
    </div>}
    {step===1&&(role==="BRAND"?<div className="space-y-5">{location}{field("address","Street address","Area, building or street",false)}</div>:<div className="space-y-6"><MultiSelectDropdown title="Content categories" items={categories} selected={cats} onChange={setCats}/><div className="border-t border-slate-100 pt-5"><MultiSelectDropdown title="Creator specialties" items={specialties} selected={specs} onChange={setSpecs}/></div><label className={labelClass}>Languages you create in <span className="font-normal text-slate-400">· Optional</span><input className={inputClass} placeholder="English, Hindi" value={v.languages} onChange={event=>set("languages",event.target.value)}/><span className="mt-1 block text-xs font-normal text-slate-500">Separate multiple languages with commas.</span></label></div>)}
    {step===2&&<div className="space-y-5">{location}{role==="BRAND"?<><div className="grid gap-4 sm:grid-cols-2">{field("contactName","Contact person","Full name",true)}{field("phone","Phone number","+91 98765 43210",true,"tel")}{field("contactEmail","Business email","name@company.com",false,"email")}{field("gstin","GSTIN","Optional",false)}</div></>:<div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><span>🔒</span> Your number stays private</div><p className="mt-1 text-xs leading-5 text-emerald-800">It won’t appear on your public profile or be shared with brands. Only authorized Buildin administrators can access it.</p>{field("phone","Private contact number","+91 98765 43210",true,"tel")}</div>}</div>}
    {error&&<p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="mt-7 flex items-center gap-3 border-t border-slate-100 pt-5">{step>0&&<button type="button" onClick={()=>{setError("");setStep(value=>value-1);}} className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">← Back</button>}{step<total-1?<button type="button" disabled={pinLoading} onClick={next} className="flex-1 rounded-xl bg-[#0b1514] px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800 disabled:opacity-50">Continue <span className="ml-1">→</span></button>:<button type="button" disabled={loading||pinLoading} onClick={submit} className="flex-1 rounded-xl bg-[#0b1514] px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800 disabled:opacity-50">{loading?"Saving your setup…":"Finish setup ✓"}</button>}</div>
    <p className="mt-4 text-center text-xs text-slate-400">You can update your profile details later in settings.</p>
   </section>
   <p className="mt-5 text-center text-xs text-slate-500">BUILDIN · A better way to build collaborations</p>
  </div>
 </main>;
}
