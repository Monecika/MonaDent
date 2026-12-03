# Clinical chart redesign

## Moldova reference

The Ministry of Health lists **Form 043/e — Fișa medicală a bolnavului stomatologic** as the dental patient record in [Order 828/2011](https://ms.gov.md/sites/default/files/legislatie/ordinul_nr._828_din_31.10.2011.pdf#page=4). The Ministry's current dental service standards require entries to identify their author and time and to support the diagnosis, prescribed treatment, course, and result ([Standard 3.2](https://ms.gov.md/wp-content/uploads/2026/09/6.-Standardele-servicii-medicale-stomatologice.pdf#page=12)). The redesign should organize the patient page around the clinical record and encounters, not treat the odontogram as the whole record.

## Why the current chart is misleading

- The tooth editor stores assessment states, diagnoses, and restorations in one `findings` list.
- The screen groups diagnoses separately from restorations, and both can be selected together. The screenshot shows a tooth with both `Carie` and `Coroană`.
- `Plombă`, `Coroană`, and `Implant` describe a tooth/restoration state. They do not record a procedure performed during a visit.
- Tooth updates create a generic history event. The history entity has a nullable `visitId`, but updates do not associate the event with a visit or store a treatment plan, procedure, materials, or outcome.
- `PERIODONTITIS` and `ROOT_PROBLEM` are separate stored values, but the chart colors both red at the root. That makes distinct concepts look equivalent.

## Proposed concepts

### Tooth chart

Keep the odontogram as the current, longitudinal snapshot of each tooth. Store separately:

- tooth presence and dentition type;
- current diagnoses/clinical findings, with the clinic-approved classification and affected surface when relevant;
- existing restorations or prosthetic state;
- assessment date, author, and notes.

Do not make the color of a tooth the data model. The diagram is a view over the active diagnoses, missing/present state, and existing restorations, so more than one clinically valid fact can be visible at once.

### Visit record

Treat each clinical visit as an encounter. A visit can contain multiple teeth, multiple diagnoses, and multiple procedures. A diagnosis and its treatment must be independently selectable and may coexist. For each procedure, record the tooth/surface, procedure, status or result, materials/notes where required, the clinician who performed it, and the time it occurred. Keep the person who entered the record distinct from the clinician who performed the treatment.

The current `Visit` is created from appointments and has only a description and notes. It is not yet a clinical encounter note and has no diagnosis or procedure collection. The redesign must make the encounter the place where clinical work is recorded; the appointment remains scheduling data.

### History

Preserve an immutable timeline of assessments and procedures. Show the clinical date, the person who performed the treatment, and the person who recorded or changed the entry when those are different. Link visit-based events to their visit instead of representing treatment as a change to the tooth's current finding list.

## Migration and compatibility

- Preserve existing patient tooth findings and history; do not silently discard or reinterpret clinical entries.
- Map old findings into the new diagnosis and restoration concepts only where the mapping is unambiguous. Keep uncertain legacy values visible as legacy notes for clinician review.
- Add new visit procedure records without requiring old history entries to pretend they were visit procedures.
- Keep API/UI compatibility during rollout until the frontend and backend both use the new model.

## Clinical catalog requiring clinic validation

Before encoding fixed options, have a Moldovan dentist or the client confirm:

- the diagnosis names and codes expected by the clinic;
- how caries depth/stage/activity should be recorded;
- the trauma categories and any affected-surface notation;
- the procedure/treatment list and any required materials, statuses, and outcomes;
- whether a diagnosis such as apical periodontitis is distinct from the clinic's intended meaning of “problemă la rădăcină.”

Research found a Moldovan university source that teaches caries by **stadiu de maculă, superficială, medie, profundă**. That is a topographic/depth vocabulary; it is not the same thing as ICDAS. ICDAS records visual severity from 0 to 6, commonly grouped as initial (1–2), moderate (3–4), and extensive (5–6). Store the selected system with the value so the two cannot be confused. [USMF clinical odontotherapy curriculum](https://odontologie.usmf.md/sites/default/files/inline-files/Curriculum%20Odontoterapie%20clinica.pdf#page=6), [ADA caries guidance](https://www.ada.org/resources/ada-library/oral-health-topics/caries-risk-assessment-and-management/).

For trauma, the selectable IADT injury families include fractures and luxations, with distinct categories such as enamel/dentin/pulp/root fractures and concussion, subluxation, extrusion, lateral luxation, intrusion, and avulsion. Moldova's Ministry protocol list includes pediatric oro-maxillofacial soft-tissue and bone trauma protocols, but the reviewed page did not expose a complete adult tooth-trauma catalog. The app should capture the injury kind and follow-up without presenting the software as a treatment authority. [IADT professional guidelines](https://iadt-dentaltrauma.org/bkk/for-professionals.html), [Moldova Ministry dentistry protocols](https://ms.gov.md/legislatie/ghiduri-protocoale-standarde/stomatologie/).

Periodontal disease uses its own case classification; the EFP 2017 framework has stages I–IV and grades A–C. Endodontic records should distinguish pulpal and periapical diagnoses rather than combine them into “root problem.” The AAE/ESE diagnostic terminology is being updated, which is another reason to save the classification source and code instead of hard-coding a permanent, universal enum. [EFP consensus report](https://www.efp.org/fileadmin/uploads/efp/Documents/Campaigns/New_Classification/Reports/Consensus_report__Workgroup_2__Papapanou_et_al-2018-Journal_of_Clinical_Periodontology.pdf#page=4), [AAE/ESE terminology update](https://www.aae.org/specialty/diagnostic-terminology-stakeholder-input/).

This is evidence for useful starter options, not proof that every option is mandated by Moldova. The Ministry standards emphasize a traceable record with author/time and enough information to support diagnosis, treatment, clinical course, and result. The application stores clinician, recorder, timestamp, site, diagnosis/classification, plan, performed procedure, material, and outcome as separate fields. A clinic dentist should still approve the final vocabulary and required fields before production use.

## Delivery sequence

1. Establish separate diagnosis, tooth-state/restoration, and procedure concepts in the API and backend. Keep the existing findings API during transition.
2. Add visit-level clinical records with independent diagnosis and procedure entries, recorded author, treating clinician, timestamps, tooth/surface links, and procedure outcomes.
3. Rework the patient page so the odontogram is a readable summary and the encounter workflow captures diagnoses and treatments separately. Show distinct visual marks for distinct concepts.
4. Migrate legacy tooth findings without deleting the original source values. Treat ambiguous items as legacy entries for clinical review.
5. Update the medical record export to reflect the encounter sequence and the approved Moldovan chart vocabulary.

Each phase must preserve old patient history and remain deployable. Do not remove the legacy API or columns until the new flow has been verified against existing data.

## Work implemented on `feature/clinical-chart-redesign`

- Added separate `visit_diagnoses` and `visit_procedures` persistence and API resources. Both attach independently to the same visit and optional tooth; each records the clinical clinician, recorder, and clinical/creation timestamps.
- Added optional structured tooth-condition and resulting-restoration selections to visit entries. When selected for a current tooth, these update its current odontogram state and append a tooth-history event linked to the visit; free-text diagnoses and procedures remain independent records.
- Added separate `conditions` and `restorations` fields to the tooth record and to tooth-history snapshots. The legacy combined `findings` field remains as a deprecated API/database projection for older clients.
- Added a data migration that splits existing findings by their existing enum values while retaining the original findings and history. `ROOT_PROBLEM` remains distinct from `PERIODONTITIS`; `TRAUMA` is now an available condition.
- Added a follow-up migration that converts each legacy `ROOT_PROBLEM` episode into an active or resolved diagnosis review record, linked to its original tooth/history event and visit when available. It preserves the ambiguous source label for clinician confirmation instead of guessing a modern diagnosis; unresolved migrated records appear in the patient view and can be resolved from a visit.
- Kept diagnosis classification, affected area, procedure, materials, and outcome open text/code fields pending clinic review. The schema does not claim that a particular caries grading system or local term is approved.
- Added separate diagnosis and procedure forms to each visit's clinical record view. The two forms can be completed for the same tooth; their history entries show who diagnosed/performed the work and who entered it.
- Diagnoses now have an explicit `ACTIVE` / `RESOLVED` lifecycle. Resolving a diagnosis records who and when; if that diagnosis was driving the tooth's current chart condition, the condition is removed from the current snapshot while the diagnosis and tooth-history event remain in the record.
- Added a patient treatment plan separate from completed procedures. Items carry an optional diagnosis/tooth link, category, priority, planned date, notes, creator/updater, and status (`PROPOSED`, `ACCEPTED`, `SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `DECLINED`, `CANCELLED`). A performed procedure can link to its diagnosis and plan item; completing the procedure completes the linked plan item.
- Added Moldova curriculum caries stages, a separate ICDAS set, trauma types informed by IADT, and EFP periodontal stage/grade options. Each saved diagnosis can record its category and named classification system. Legacy “root problem” values remain readable but are no longer offered as a new selectable diagnosis; new records should distinguish pulpal, apical, periodontal, and trauma diagnoses.
- Added clinician selectors to visit diagnosis and procedure forms. Visit-linked tooth-history events now retain both the responsible clinician and the user who recorded the change; legacy events keep their original attribution without inferred clinician names.
- Updated the odontogram so restorations can coexist with conditions, and root problems and periodontitis have distinct markers.
- Added visit diagnoses and procedures to the patient medical record printout.
- Kept the existing tooth `findings` API and source JSON intact so existing patient records remain readable during rollout.

The legacy field remains deliberately available during rollout, but the backend and odontogram now read and write condition and restoration arrays independently. Existing diagnosis/procedure free-text remains supported alongside the starter catalog. The per-visit data is now structured so a future printable encounter report can include linked diagnoses, proposed/accepted/completed treatment, actual procedures, materials, outcomes, and authors without trying to reconstruct those facts from free-text notes.

## Acceptance criteria

- A clinician can record a diagnosis and a treatment for the same tooth during the same visit without one replacing the other.
- A treatment is a dated visit-level procedure, not merely a current tooth status such as `Coroană`.
- The plan can exist before a procedure and records acceptance/decline/scheduling; a completed procedure can close the linked plan item.
- A diagnosis remains in history after treatment and can be marked resolved without erasing its original record.
- The timeline identifies who performed the procedure and who recorded it, with timestamps.
- Current tooth chart state is derived from or updated by clinical events without erasing prior history.
- Diagnosis, restoration, and treatment labels/colors are distinct and clinically approved.
- Existing data remains available through the migration and can be reviewed if its meaning is ambiguous.
