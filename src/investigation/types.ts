export type Rule = {allOf:Rule[]}|{anyOf:Rule[]}|{not:Rule}|{evidence:string}|{deduction:string}|{presented:{character:string;evidence:string}}|{observation:string}|{visited:string}|{independent:{evidence:string[];min:number}}
export type EvidenceVisual =
 | {kind:'chat';contact:string;subtitle?:string;messages:{from:'them'|'me';text:string;time:string}[]}
 | {kind:'document';header:string;fields:{label:string;value:string;highlight?:boolean}[];footer?:string}
 | {kind:'register';header:string;columns:string[];rows:string[][];note?:string}
 | {kind:'call_log';entries:{name:string;time:string;kind:'in'|'out'|'missed';note?:string}[]}
 | {kind:'image';url:string;caption?:string;aspect?:string}
 | {kind:'cctv';title:string;frames:{time:string;label:string;imageUrl?:string}[];pickupFrame?:number}
 | {kind:'serial_compare';leftTitle:string;leftCode:string;rightTitle:string;rightCode:string}
export type BriefingLine = {id:string;speaker:string;role:string;text:string;when?:Rule;priority?:number}
export type BuiltinPropKind =
 | 'cctv_cam'|'chai_stain'|'register_book'|'cricket_bag'|'evidence_box'|'phone_prop'|'parcel_box'
 | 'sofa'|'bed_double'|'bed_single'|'dining_table'|'coffee_table'|'desk'|'chair'|'wardrobe'|'fridge'|'gas_stove'
 | 'charpai'|'hand_pump'|'chawl_bench'|'lantern'|'tv_unit'|'safe_box'|'laptop'
 | 'broken_vase'|'blood_marks'|'body_outline'|'tyre_marks'|'car_sedan'|'car_blood_cloth'
 | 'murder_knife'|'gun'|'shell_casing'|'footprint'|'family_photo'|'note_paper'
 | 'tree_pine'|'tree_leafy'|'bush'|'rock'|'log'|'campfire'|'tent'
export type LocationBlueprintId = 'society_flat'|'rich_house'|'simple_home'|'chawl'|'village'|'forest'
export type AtmosphereId = 'rain_dusk'|'fog_forest'|'night_indoor'|'warm_evening'|'morning_clear'
export type CaseIntroStyle = 'walk_in'|'station_call'|'direct_call'|'constable_brief'
export type CaseIntroConfig = {
 style:CaseIntroStyle
 callerLabel?:string
 complainantLine?:string
 rameshLine?:string
 inspectorLine?:string
 briefLine?:string
 complainantAtStationAfterIntro?:boolean
}
export type WorldObject = {
 id:string;label:string;scene:string;position:[number,number,number];range?:number;
 prop:BuiltinPropKind|string;modelUrl?:string;fallbackProp?:BuiltinPropKind;
 observation?:string;revealsEvidence?:string;tint?:string;rotation?:[number,number,number];scale?:number
}
export type BlueprintPropSpec = {
 id:string;label:string;asset:string;zone?:string;position?:[number,number,number];rotationY?:number;
 tint?:string;scale?:number;observation?:string;revealsEvidence?:string;requires?:Rule
}
export type BlueprintLocationSpec = {
 id:string;name:string;blueprint:LocationBlueprintId;atmosphere?:AtmosphereId;
 subtitle?:string;unlockWhen?:Rule;description?:string;props?:BlueprintPropSpec[];
}
export type WorldBlueprint = {
 locations:BlueprintLocationSpec[];
}
export type Evidence = {id:string;title:string;description:string;category:string;source:string;time?:string;location:string;characters:string[];prerequisite?:Rule;detail?:{requires:Rule;description:string};visual?:EvidenceVisual}
export type Question = {id:string;label:string;answer:string;evidence?:string;observation?:string;revealPeople?:string[];requires?:Rule;showWhen?:Rule;alternate?:{requires:Rule;answer:string}[]}
export type ConditionalFact = {fact:string;when?:Rule}
export type CharacterPersona = {
 age?:number
 hometown?:string
 residence?:string
 tenure?:string
 background?:string
 routine?:string
 tone?:string
 relationships?:string[]
 knowsNothingAbout?:string[]
}
export type Person = {
 id:string;name:string;role:string;model?:string;portrait?:string;startsKnown?:boolean;aiFacts?:string[];
 persona?:CharacterPersona;publicFacts?:string[];coverStory?:string[];guardedFacts?:ConditionalFact[];
 homeLocation?:string;location?:string;locationShifts?:{when:Rule;location:string}[];
 questions:Question[]
}
export type Deduction = {id:string;label:string;relation:string;requires:Rule;evidence:string[];alternatives?:string[][]}
export type TourStop = {position:[number,number,number];lookAt?:[number,number,number];line:string;durationSec?:number;observation?:string;requestRecord?:string;askQuestion?:{character:string;question:string}}
export type GuidedTour = {id:string;guide:string;scene:string;label:string;triggerKeywords:string[];stops:TourStop[];showWhen?:Rule;onCompleteOpenTab?:'evidence'|'briefing'|'board'|'media'|'timeline'|'notebook'|'report'}
export type OffenceOption = { code: string; label: string }
export type ConfrontationChain = { target: string; requiredEvidence: string[]; deductionId?: string; breakdownLine?: string }
export type ObjectiveRule = { when?: Rule; textHinglish: string; textEnglish: string; waypoint?: [number, number, number] | null; priority?: number }
export type SceneTemplateId = 'academy' | 'flat_2bhk'
export type CustomNpcPlacement = {
 personId:string;position:[number,number,number];rotationY?:number;model?:string;label?:string
}
export type SceneConfig = {
 template:SceneTemplateId
 title?:string
 subtitle?:string
 atmosphere?:'rain_dusk'|'night_indoor'|'warm_evening'
 spawn?:[number,number,number]
 jeepPosition?:[number,number,number]
 npcPlacements?:CustomNpcPlacement[]
 evidenceMarkers?:{id:string;label:string;position:[number,number,number];prop:BuiltinPropKind;observation?:string;revealsEvidence?:string}[]
}
export type CaseDefinition = {
 id:string;schemaVersion:number;version:string;title:string;hindiTitle:string;description:string;location:string;difficulty:string;duration:string;complaint:string;
 persons:Person[];locations:{id:string;name:string;description:string}[];evidence:Evidence[];
 records:{id:string;label:string;location:string;evidence:string;requires?:Rule;showWhen?:Rule}[];
 deductions:Deduction[];confrontations:Rule[];proofs:Rule[];mandatoryFacts:string[];
 truth:{culprit:string;victim:string;victims?:string[];serial:string;reconstruction:string};hints:{text:string;alternatives?:{when:Rule;text:string}[]}[];
 offences?:OffenceOption[];
 confrontationChains?:ConfrontationChain[];
 objectives?:ObjectiveRule[];
 mechanics:{cctvRecord:string;cctvEvidence:string;pickupFrame:number;photoRecord:string;photoEvidence:string;recoveryEvidence:string;invoiceEvidence:string;verifiedEvidence:string;searchLocation:string;challengeCharacter:string;challengeDeduction:string;confessionEvidence:string;confessionQuestion:string;challengeObservation:string;recoveryTarget:string;inspectRequires?:Rule;crimeCode:string;optionalScores:{deduction?:string;evidence?:string;points:number}[]}
 briefing?:BriefingLine[];
 worldObjects?:WorldObject[];
 tours?:GuidedTour[];
 sceneConfig?:SceneConfig;
 worldBlueprint?:WorldBlueprint;
 intro?:CaseIntroConfig;
 assets?:{allowedHosts?:string[]};
}
export type DialogueEntry={character:string;question:string;answer:string;sequence:number}
export type Command={id:string;target:string;status:'QUEUED'|'IN_PROGRESS'|'COMPLETED';result?:string}
export type Report={suspect:string;crime:string;evidence:string[];deductions:string[];reason:string}
export type PointsBreakdown={base:number;timeBonus:number;evidenceBonus:number;deductionBonus:number;dialogueBonus:number;hintPenalty:number;attemptPenalty:number}
export type CaseResult={status:'SOLVED'|'FAILED';score:number;points?:number;maxPoints?:number;elapsedSec?:number;pointsBreakdown?:PointsBreakdown;reconstruction:string;reason:string}
export type InvestigationEvent={id:string;sequence:number;caseId:string;actorId:string;type:string;target:string;outcome:string;at:string}
export type State={schemaVersion:1;caseId:string;caseVersion:string;investigationId:string;startedAt:string;status:'ACTIVE'|'SOLVED'|'FAILED';location:string;visited:string[];evidence:string[];observations:string[];deductions:string[];presented:Record<string,string[]>;dialogue:DialogueEntry[];events:InvestigationEvent[];commands:Command[];notes:{id:string;text:string;character?:string;evidence?:string}[];hints:number;attempts:number;reportAttempts:{suspect:string;evidence:string[];deductions:string[];result:string;at:string}[];recovery?:{source:string;target:string;officer:string;at:string};result?:CaseResult}
export type Action=
 |{type:'VISIT';location:string}|{type:'OBSERVE';observation:string;label?:string;evidence?:string}|{type:'ASK';character:string;question:string}|{type:'REQUEST';record:string}
 |{type:'CAPTURE_CCTV';frame:number}|{type:'INSPECT_PHOTO'}|{type:'PRESENT';character:string;evidence:string}
 |{type:'DEDUCE';deduction:string;evidence:string[]}|{type:'REMOVE_DEDUCTION';deduction:string}|{type:'CHALLENGE';character:string}|{type:'RECOVER';target:string;method:'search'|'surrender'|'delegate'}
 |{type:'VERIFY';serial:string}|{type:'COMMAND';command:string;target:string}|{type:'START_COMMAND';command:string}|{type:'COMPLETE_COMMAND';command:string}
 |{type:'NOTE';text:string;character?:string;evidence?:string}|{type:'EDIT_NOTE';id:string;text:string}|{type:'DELETE_NOTE';id:string}|{type:'HINT'}
 |{type:'REPORT';report:Report;confirmWrong?:boolean}
export type Outcome={ok:boolean;message:string;code?:string}
