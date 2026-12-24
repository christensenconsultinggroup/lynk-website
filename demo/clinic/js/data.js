/* Reference data: drugs, diagnosis codes, sample fee schedule, labs, vaccines, interactions, note templates.
   The fee schedule is a SAMPLE. Each clinic imports its own province's or payer's schedule in Setup. */
const DRUGS=[
 ['Amlodipine','2.5 mg|5 mg|10 mg','tablet','Calcium channel blocker','Take 1 tablet by mouth once daily'],
 ['Ramipril','2.5 mg|5 mg|10 mg','capsule','ACE inhibitor','Take 1 capsule by mouth once daily'],
 ['Lisinopril','5 mg|10 mg|20 mg','tablet','ACE inhibitor','Take 1 tablet by mouth once daily'],
 ['Losartan','25 mg|50 mg|100 mg','tablet','Angiotensin receptor blocker','Take 1 tablet by mouth once daily'],
 ['Hydrochlorothiazide','12.5 mg|25 mg','tablet','Thiazide diuretic','Take 1 tablet by mouth every morning'],
 ['Furosemide','20 mg|40 mg','tablet','Loop diuretic','Take 1 tablet by mouth every morning'],
 ['Metoprolol','25 mg|50 mg','tablet','Beta blocker','Take 1 tablet by mouth twice daily'],
 ['Bisoprolol','2.5 mg|5 mg|10 mg','tablet','Beta blocker','Take 1 tablet by mouth once daily'],
 ['Atorvastatin','10 mg|20 mg|40 mg|80 mg','tablet','Statin','Take 1 tablet by mouth once daily'],
 ['Rosuvastatin','5 mg|10 mg|20 mg','tablet','Statin','Take 1 tablet by mouth once daily'],
 ['Apixaban','2.5 mg|5 mg','tablet','Anticoagulant','Take 1 tablet by mouth twice daily'],
 ['Warfarin','1 mg|2 mg|5 mg','tablet','Anticoagulant','Take as directed by INR clinic'],
 ['Clopidogrel','75 mg','tablet','Antiplatelet','Take 1 tablet by mouth once daily'],
 ['ASA','81 mg','tablet','Antiplatelet','Take 1 tablet by mouth once daily'],
 ['Metformin','500 mg|850 mg|1000 mg','tablet','Biguanide','Take 1 tablet by mouth twice daily with meals'],
 ['Gliclazide MR','30 mg|60 mg','tablet','Sulfonylurea','Take 1 tablet by mouth once daily with breakfast'],
 ['Empagliflozin','10 mg|25 mg','tablet','SGLT2 inhibitor','Take 1 tablet by mouth once daily'],
 ['Sitagliptin','50 mg|100 mg','tablet','DPP-4 inhibitor','Take 1 tablet by mouth once daily'],
 ['Insulin glargine','100 units/mL','injection','Insulin','Inject 10 units under the skin at bedtime'],
 ['Levothyroxine','25 mcg|50 mcg|75 mcg|100 mcg','tablet','Thyroid hormone','Take 1 tablet by mouth every morning on an empty stomach'],
 ['Salbutamol','100 mcg/dose','inhaler','Short-acting beta agonist','Inhale 1 to 2 puffs every 4 to 6 hours as needed'],
 ['Budesonide/formoterol','200/6 mcg','inhaler','Inhaled steroid + LABA','Inhale 1 puff twice daily'],
 ['Fluticasone','125 mcg/dose','inhaler','Inhaled corticosteroid','Inhale 2 puffs twice daily'],
 ['Montelukast','10 mg','tablet','Leukotriene antagonist','Take 1 tablet by mouth at bedtime'],
 ['Amoxicillin','250 mg|500 mg','capsule','Penicillin','Take 1 capsule by mouth three times daily for 10 days'],
 ['Amoxicillin/clavulanate','875/125 mg','tablet','Penicillin','Take 1 tablet by mouth twice daily for 7 days'],
 ['Cephalexin','250 mg|500 mg','capsule','Cephalosporin','Take 1 capsule by mouth four times daily for 7 days'],
 ['Azithromycin','250 mg','tablet','Macrolide','Take 2 tablets on day 1, then 1 tablet daily for 4 days'],
 ['Clarithromycin','250 mg|500 mg','tablet','Macrolide','Take 1 tablet by mouth twice daily for 7 days'],
 ['Doxycycline','100 mg','capsule','Tetracycline','Take 1 capsule by mouth twice daily for 7 days'],
 ['Nitrofurantoin','100 mg','capsule','Urinary antibacterial','Take 1 capsule by mouth twice daily for 5 days'],
 ['Sulfamethoxazole/trimethoprim','800/160 mg','tablet','Sulfonamide','Take 1 tablet by mouth twice daily for 3 days'],
 ['Ciprofloxacin','250 mg|500 mg','tablet','Fluoroquinolone','Take 1 tablet by mouth twice daily for 3 days'],
 ['Sertraline','25 mg|50 mg|100 mg','tablet','SSRI','Take 1 tablet by mouth once daily'],
 ['Escitalopram','10 mg|20 mg','tablet','SSRI','Take 1 tablet by mouth once daily'],
 ['Citalopram','10 mg|20 mg','tablet','SSRI','Take 1 tablet by mouth once daily'],
 ['Venlafaxine XR','37.5 mg|75 mg|150 mg','capsule','SNRI','Take 1 capsule by mouth once daily with food'],
 ['Bupropion XL','150 mg|300 mg','tablet','Antidepressant','Take 1 tablet by mouth every morning'],
 ['Trazodone','50 mg','tablet','Antidepressant','Take 1 tablet by mouth at bedtime as needed for sleep'],
 ['Quetiapine','25 mg|100 mg','tablet','Antipsychotic','Take 1 tablet by mouth at bedtime'],
 ['Lorazepam','0.5 mg|1 mg','tablet','Benzodiazepine','Take 1 tablet by mouth up to twice daily as needed'],
 ['Zopiclone','3.75 mg|7.5 mg','tablet','Sedative','Take 1 tablet by mouth at bedtime as needed'],
 ['Gabapentin','100 mg|300 mg','capsule','Anticonvulsant','Take 1 capsule by mouth three times daily'],
 ['Pregabalin','25 mg|75 mg','capsule','Anticonvulsant','Take 1 capsule by mouth twice daily'],
 ['Ibuprofen','200 mg|400 mg|600 mg','tablet','NSAID','Take 1 tablet by mouth every 6 to 8 hours as needed with food'],
 ['Naproxen','250 mg|500 mg','tablet','NSAID','Take 1 tablet by mouth twice daily with food'],
 ['Celecoxib','100 mg|200 mg','capsule','NSAID','Take 1 capsule by mouth once daily'],
 ['Acetaminophen','325 mg|500 mg','tablet','Analgesic','Take 1 to 2 tablets every 6 hours as needed, maximum 4 g a day'],
 ['Tramadol','50 mg','tablet','Opioid','Take 1 tablet by mouth every 6 hours as needed for pain'],
 ['Hydromorphone','1 mg|2 mg','tablet','Opioid','Take 1 tablet by mouth every 4 hours as needed for pain'],
 ['Oxycodone','5 mg|10 mg','tablet','Opioid','Take 1 tablet by mouth every 6 hours as needed for pain'],
 ['Codeine/acetaminophen','30/300 mg','tablet','Opioid','Take 1 to 2 tablets every 6 hours as needed'],
 ['Pantoprazole','20 mg|40 mg','tablet','Proton pump inhibitor','Take 1 tablet by mouth once daily before breakfast'],
 ['Omeprazole','20 mg','capsule','Proton pump inhibitor','Take 1 capsule by mouth once daily before breakfast'],
 ['Ondansetron','4 mg|8 mg','tablet','Antiemetic','Take 1 tablet by mouth every 8 hours as needed for nausea'],
 ['Prednisone','5 mg|50 mg','tablet','Corticosteroid','Take as directed'],
 ['Allopurinol','100 mg|300 mg','tablet','Xanthine oxidase inhibitor','Take 1 tablet by mouth once daily'],
 ['Colchicine','0.6 mg','tablet','Antigout','Take 1 tablet by mouth twice daily as needed for gout flare'],
 ['Tamsulosin','0.4 mg','capsule','Alpha blocker','Take 1 capsule by mouth once daily after a meal'],
 ['Alendronate','70 mg','tablet','Bisphosphonate','Take 1 tablet weekly with a full glass of water, sit upright 30 minutes'],
 ['Vitamin D3','1000 units','tablet','Vitamin','Take 1 tablet by mouth once daily'],
 ['Methylphenidate ER','18 mg|36 mg','tablet','Stimulant','Take 1 tablet by mouth every morning'],
 ['Cetirizine','10 mg','tablet','Antihistamine','Take 1 tablet by mouth once daily as needed'],
 ['Fluticasone nasal','50 mcg/spray','spray','Nasal corticosteroid','2 sprays in each nostril once daily'],
 ['Mupirocin 2%','2%','cream','Topical antibiotic','Apply to affected area three times daily for 7 days'],
 ['Hydrocortisone 1%','1%','cream','Topical corticosteroid','Apply thinly twice daily for up to 7 days'],
 ['Clotrimazole 1%','1%','cream','Antifungal','Apply twice daily for 2 weeks'],
 ['Oral contraceptive (levonorgestrel/EE)','0.15/0.03 mg','tablet','Hormonal contraceptive','Take 1 tablet by mouth daily'],
].map(([name,str,form,cls,sig])=>({name,strengths:str.split('|'),form,cls,sig}));
const drugByName=n=>DRUGS.find(d=>d.name.toLowerCase()===String(n||'').toLowerCase());
const CONTROLLED=['Opioid','Benzodiazepine','Stimulant','Sedative'];

/* ICD-10 diagnosis codes (WHO ICD-10; check your payer's version, e.g. ICD-10-CA or ICD-10-CM) */
const ICD=[['I10','Essential (primary) hypertension'],['E11.9','Type 2 diabetes mellitus without complications'],['E11.65','Type 2 diabetes with hyperglycaemia'],['E78.5','Hyperlipidaemia, unspecified'],['I48.91','Atrial fibrillation, unspecified'],['I50.9','Heart failure, unspecified'],['I25.10','Coronary artery disease'],['J45.909','Asthma, unspecified'],['J44.9','Chronic obstructive pulmonary disease'],['J06.9','Acute upper respiratory infection'],['J02.9','Acute pharyngitis'],['J02.0','Streptococcal pharyngitis'],['J01.90','Acute sinusitis'],['J20.9','Acute bronchitis'],['J18.9','Pneumonia, unspecified organism'],['H66.90','Otitis media'],['N39.0','Urinary tract infection'],['K21.9','Gastro-oesophageal reflux disease'],['K59.00','Constipation'],['A09','Gastroenteritis'],['F32.9','Depressive episode, unspecified'],['F41.1','Generalized anxiety disorder'],['F90.0','ADHD, predominantly inattentive'],['G47.00','Insomnia'],['G43.909','Migraine'],['M54.5','Low back pain'],['M25.561','Pain in right knee'],['M17.9','Osteoarthritis of knee'],['M10.9','Gout'],['M81.0','Osteoporosis'],['E03.9','Hypothyroidism'],['E66.9','Obesity'],['D64.9','Anaemia, unspecified'],['L30.9','Dermatitis'],['L03.90','Cellulitis'],['B35.4','Tinea corporis'],['R51','Headache'],['R05','Cough'],['R50.9','Fever'],['R10.9','Abdominal pain'],['N40.0','Benign prostatic hyperplasia'],['Z00.00','General adult medical examination'],['Z00.129','Well-child visit'],['Z23','Encounter for immunization'],['Z30.09','Contraception counselling'],['Z71.3','Dietary counselling'],['Z79.01','Long-term anticoagulant use'],['Z13.1','Diabetes screening'],['Z12.11','Colorectal cancer screening'],['U07.1','COVID-19']];
const icdText=c=>(ICD.find(x=>x[0]===c)||[c,''])[1];

/* SAMPLE fee schedule: neutral codes, illustrative amounts. Import the real one in Setup → Fee schedule. */
const SAMPLE_FEES=[
 ['V-MIN','Minor assessment',24.00,'plan'],['V-INT','Intermediate assessment',38.00,'plan'],['V-GEN','General assessment / complete physical',85.00,'plan'],
 ['V-CHR','Chronic disease follow-up',45.00,'plan'],['V-MH','Counselling / mental health, per 30 min',70.00,'plan'],['V-VIRT','Virtual visit (video or phone)',30.00,'plan'],
 ['V-WELL','Well-baby / well-child visit',42.00,'plan'],['V-PAP','Cervical screening',35.00,'plan'],['P-IMM','Immunization, injection',8.00,'plan'],
 ['P-INJ','Therapeutic injection',10.00,'plan'],['P-SUT','Laceration repair, simple',45.00,'plan'],['P-CRYO','Cryotherapy, skin lesion',20.00,'plan'],
 ['P-ECG','Electrocardiogram, interpretation',15.00,'plan'],['P-SPIRO','Spirometry',30.00,'plan'],['M-DMGT','Diabetes management incentive (annual)',75.00,'plan'],
 ['T-VISIT','Therapy / physio treatment visit',85.00,'insurer'],['U-NOTE','Sick note',25.00,'patient'],['U-FORM','Insurance / employer form',60.00,'patient'],['U-TRAN','Chart transfer to another clinic',40.00,'patient'],
 ['U-MISS','Missed appointment fee',50.00,'patient'],['U-DRV','Driver medical exam',120.00,'patient'],['U-TRAV','Travel consultation',75.00,'patient']];

const APPT_TYPES=[['visit','Office visit',15,'#0d6b74'],['long','Long visit / physical',30,'#5b3fa0'],['chronic','Chronic disease review',20,'#b4541a'],['virtual','Virtual visit',15,'#1f6fbf'],['procedure','Procedure',30,'#a1263a'],['imm','Immunization (nurse)',10,'#2f7d32'],['newpt','New patient intake',40,'#7a5a00']];
const AT=k=>APPT_TYPES.find(a=>a[0]===k)||APPT_TYPES[0];
const APPT_ST={booked:['Booked',''],confirmed:['Confirmed',''],arrived:['Arrived','w'],room:['In room','w'],done:['Seen','o'],noshow:['No-show','a'],cancelled:['Cancelled','a']};

const LABS=[['HBA1C','Hemoglobin A1c','%',4.0,6.0],['GLU','Glucose, fasting','mmol/L',3.6,6.0],['CHOL','Total cholesterol','mmol/L',0,5.2],['LDL','LDL cholesterol','mmol/L',0,3.4],['HDL','HDL cholesterol','mmol/L',1.0,9],['TG','Triglycerides','mmol/L',0,1.7],['CR','Creatinine','µmol/L',50,110],['EGFR','eGFR','mL/min/1.73m²',60,200],['K','Potassium','mmol/L',3.5,5.0],['NA','Sodium','mmol/L',135,145],['ALT','ALT','U/L',0,40],['TSH','TSH','mIU/L',0.4,4.0],['HGB','Hemoglobin','g/L',120,160],['WBC','White blood cells','×10⁹/L',4.0,11.0],['PLT','Platelets','×10⁹/L',150,400],['INR','INR','',0.8,1.2],['FERR','Ferritin','µg/L',30,300],['B12','Vitamin B12','pmol/L',150,700],['UACR','Urine albumin/creatinine','mg/mmol',0,2.0],['PSA','PSA','µg/L',0,4.0],['VITD','25-OH vitamin D','nmol/L',75,250],['CRP','C-reactive protein','mg/L',0,8]];
const LAB_PANELS={'Diabetes follow-up':['HBA1C','GLU','CR','EGFR','UACR','LDL'],'Lipid panel':['CHOL','LDL','HDL','TG'],'Kidney and electrolytes':['CR','EGFR','K','NA'],'Complete blood count':['HGB','WBC','PLT'],'Thyroid':['TSH'],'Anticoagulation':['INR'],'Annual physical':['GLU','CHOL','LDL','HDL','CR','EGFR','HGB','TSH'],'Fatigue workup':['HGB','FERR','B12','TSH','VITD']};
const LAB=c=>LABS.find(l=>l[0]===c)||[c,c,'',null,null];
const labFlag=(c,v)=>{const l=LAB(c),x=parseFloat(v);if(!isFinite(x)||l[3]==null)return'';return x<l[3]?'L':x>l[4]?'H':''};

const VACCINES=['Influenza (seasonal)','COVID-19','Pneumococcal conjugate','Shingles (recombinant zoster)','Tetanus-diphtheria-pertussis (Tdap)','Hepatitis B','HPV','Measles-mumps-rubella (MMR)','Varicella','RSV (older adult)'];

/* A small interaction table for prescribing checks: support only, not a full interaction database */
const INTERACT=[
 [['Anticoagulant'],['NSAID'],'major','Bleeding risk: avoid NSAIDs with an anticoagulant or use the lowest dose for the shortest time.'],
 [['Anticoagulant'],['Antiplatelet'],'major','Combined bleeding risk; confirm the indication for both.'],
 [['Warfarin'],['Sulfamethoxazole/trimethoprim','Ciprofloxacin','Clarithromycin','Azithromycin'],'major','Raises INR: check INR within 3 to 5 days or choose another antibiotic.'],
 [['Opioid'],['Benzodiazepine','Sedative','Anticonvulsant'],'major','Additive sedation and breathing risk; use the lowest doses and counsel the patient.'],
 [['ACE inhibitor','Angiotensin receptor blocker'],['ACE inhibitor','Angiotensin receptor blocker'],'major','ACE inhibitor with ARB: high potassium and kidney injury risk.'],
 [['ACE inhibitor','Angiotensin receptor blocker'],['NSAID'],'moderate','NSAIDs reduce blood pressure control and may harm kidneys, especially with a diuretic.'],
 [['SSRI','SNRI'],['Tramadol','Ondansetron'],'moderate','Serotonin syndrome risk; watch for agitation, tremor, fever.'],
 [['SSRI','SNRI'],['NSAID','Anticoagulant','Antiplatelet'],'moderate','Higher bleeding risk, especially stomach bleeding.'],
 [['Statin'],['Clarithromycin'],'major','Muscle toxicity risk: hold the statin during clarithromycin or use azithromycin.'],
 [['Clopidogrel'],['Omeprazole'],'moderate','Omeprazole may reduce clopidogrel effect; pantoprazole is preferred.'],
 [['Levothyroxine'],['Proton pump inhibitor'],'minor','May lower levothyroxine absorption; recheck TSH.'],
 [['Quetiapine','Citalopram','Escitalopram'],['Azithromycin','Clarithromycin','Ciprofloxacin','Ondansetron'],'moderate','QT prolongation risk; consider an ECG if other risk factors.'],
 [['Allopurinol'],['Amoxicillin','Amoxicillin/clavulanate'],'minor','More rashes with allopurinol and amoxicillin.'],
];
/* Allergy cross-checks */
const ALLERGY_X={penicillin:['Penicillin','Cephalosporin'],sulfa:['Sulfonamide'],codeine:['Opioid'],nsaid:['NSAID','ASA'],asa:['NSAID','Antiplatelet'],macrolide:['Macrolide'],cephalosporin:['Cephalosporin'],fluoroquinolone:['Fluoroquinolone'],statin:['Statin'],'ace inhibitor':['ACE inhibitor'],morphine:['Opioid'],latex:[]};

const NOTE_TPL={
 'Blank SOAP':{s:'',o:'',a:'',p:''},
 'Upper respiratory infection':{s:'Cough, sore throat and congestion for __ days. No shortness of breath. No fever over 39°C.',o:'Alert, no distress. Pharynx: __. Ears: TMs clear. Chest clear, no crackles or wheeze.',a:'Viral upper respiratory infection.',p:'Rest, fluids, acetaminophen or ibuprofen as needed. Return if fever over 3 days, shortness of breath or worsening.'},
 'Hypertension follow-up':{s:'Here for blood pressure follow-up. Home readings average __/__. Taking medications as prescribed. No chest pain, headache or swelling.',o:'BP __/__, HR __. Heart sounds normal. No oedema.',a:'Hypertension, __ controlled.',p:'Continue current medications. Labs: kidney function and potassium. Follow up in 3 months.'},
 'Diabetes review':{s:'Diabetes review. Home glucose __ to __. Hypoglycaemia: none. Diet and activity: __. Foot or vision concerns: none.',o:'BP __/__. Weight __ kg. Feet: pulses present, sensation intact on monofilament.',a:'Type 2 diabetes, A1c __%.',p:'Diet and exercise counselling. Labs: A1c, kidney function, urine ACR, lipids. Eye exam yearly. Follow up in 3 months.'},
 'Annual physical':{s:'Annual health exam. Concerns: none. Lifestyle: smoking __, alcohol __ drinks a week, exercise __.',o:'BP __/__, BMI __. Heart, lungs and abdomen normal.',a:'Healthy adult; preventive care reviewed.',p:'Screening: __. Vaccines: __. Labs ordered. Return in 1 year.'},
 'Depression / anxiety follow-up':{s:'Mood follow-up. PHQ-9: __. GAD-7: __. Sleep __. No thoughts of self-harm.',o:'Calm, engaged, normal speech. Affect __.',a:'__, improving / stable / worse.',p:'Continue medication. Counselling resources given. Crisis line reviewed. Follow up in 4 weeks.'},
 'Urinary tract infection':{s:'Burning on urination and frequency for __ days. No fever or flank pain.',o:'Afebrile. No CVA tenderness. Urine dip: __.',a:'Uncomplicated cystitis.',p:'Antibiotic as prescribed. Fluids. Return if fever, flank pain or no improvement in 48 hours.'},
};
