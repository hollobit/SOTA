/**
 * Medical AI tab: cross-comparison of clinical LLMs (ChatGPT for Clinicians,
 * Med-Gemini, Med-PaLM, MedGemma), biomedical LLMs (OpenBioLLM, BioMistral,
 * Meditron, BioGPT), and medical imaging foundation models (SAM/MedSAM,
 * pathology FMs Virchow/CONCH/UNI, radiology RadFM/CheXzero, ophthalmology
 * RETFound). Mirrors PhysicalAI's category + suite + sortable-table pattern.
 */
var MedicalAI = {
    CATEGORIES: [
        {
            code: 'clinical-llm',
            label: 'Clinical LLMs',
            icon: '🩺',
            note: 'ChatGPT for Clinicians · Med-Gemini · Med-PaLM · MedGemma · Polaris · Almanac — 임상의 워크플로 전용',
            models: [
                'openai/chatgpt-clinicians-gpt54',
                'openai/gpt-rosalind',  // 2026-06-03 S50 — OpenAI life sciences model
                'google/med-gemini-3-pro',
                'google/med-gemini-l-2',
                'google/med-gemini-l-1',
                'google/med-palm-2',
                'google/med-palm-1',
                'google/medgemma-27b',
                'google/medgemma-27b-text',  // 2026-06-14 S116 — MedQA 87.7 / MMLU-Med 85.3
                'google/medgemma-9b',
                'google/medgemma-1.5-4b',
                'google/medgemma-1.5-4b-multimodal',  // 2026-06-14 S116 — Jan 2026, 3D CT/MRI + EHRQA 89.6
                'google/medgemma-2-26b-a4b-it', 'google/medgemma-2-e4b-it',  // 2026-12-04 S328 — MedGemma 2 (Gemma 4 base): MedAgentBench 86.3 / 53.3, MedCalc-Bench Verified 72.8 / 59.1, EHRQA 97.7 / 97.4
                'google/medsiglip-448',  // 2026-06-14 S116 — Jul 2025 medical SigLIP
                'google/amie-co-clinician-2026',  // 2026-06-14 S116 — RxQA MCQ 73.3 beats GPT-5.4
                'openai/chatgpt-for-clinicians',  // 2026-06-14 S116 — May 2026 GPT-5.4 medical-tuned, HB Pro LA 59.0
                'openai/gpt-5.4-chatgpt-for-clinicians',
                'hippocratic-ai/polaris-3',
                'hippocratic-ai/polaris-2',
                'hippocratic-ai/polaris-1',
                'hippocratic/polaris-5',  // 2026-06-14 S116 — Apr 2026 (skipped Polaris 4)
                'stanford/almanac-rag',
                'meta/muse-spark',  // 2026-06-14 S116 — MedXpertQA 0.784 + HealthBench Hard 0.428 SOTA
                'ucsc-vlaa/medreason-8b',  // 2026-06-14 S116 — UCSC-VLAA Apr 2025 (was MILA misattribution)
                // 2026 S213b re-verify — new clinical LLMs / agents
                'dresden/mira-ehr-agent',   // Nature Jun 2026 — autonomous EHR agent, beats physicians 87.8 vs 78.1
                'baichuan/baichuan-m2-32b', // open medical SOTA — HealthBench 60.1 / Hard 34.7 / Consensus 91.5
                'pingan/pingan-medical-3.5', // Apr 2026 — #1 HealthBench Hard 57.27
                'beihang/zmt-m1'            // TCM-Eval 96.26 (Traditional Chinese Medicine)
            ]
        },
        {
            code: 'biomedical-llm',
            label: 'Biomedical LLMs',
            icon: '🧬',
            note: 'PubMed·Clinical guideline 사전학습 — Asa-W1 (NexgeneAI medical reasoning, HealthBench Pro 80.2 SOTA) · OpenBioLLM · BioMistral · Meditron · BioGPT · Med42 · Aloe · BioMedLM · PMC-LLaMA · Me-LLaMA · ChatGPT-for-Clinicians',
            models: [
                // 2026-05 Asa-W1 — HealthBench Professional SOTA (80.2, +21.2 over ChatGPT-for-Clinicians)
                'nexgene-ai/asa-w1',
                // OpenAI clinical product line
                'openai/chatgpt-clinicians-gpt54',
                'saama/openbiollm-llama3-70b',
                'saama/openbiollm-llama3-8b',
                'biomistral/biomistral-7b',
                'epfl/meditron-70b',
                'epfl/meditron-7b',
                'openmeditron/meditron3-70b',
                'openmeditron/meditron3-8b',
                // 2026-05-29 S141 — EPFL MeditronFO pipeline (arxiv 2605.16215, world's first fully-open medical FM family)
                'swiss-ai/apertus-70b-meditronfo',     // 53.77% 5-bench avg (fully-open SOTA)
                'swiss-ai/apertus-8b-meditronfo',
                'epfl/olmo-2-32b-meditronfo',
                'epfl/eurollm-22b-meditronfo', 'epfl/eurollm-9b-meditronfo',
                'epfl/gemma-3-27b-meditronfo',         // HealthBench 58.02 beats MedGemma-27B 55.92
                'microsoft/biogpt-large',
                'stanford/clinical-camel',
                'ucl/medalpaca-13b',
                'm42-health/med42-v2-70b',
                'm42-health/med42-v2-8b',
                'hpai-bsc/aloe-beta-70b',
                'hpai-bsc/aloe-beta-8b',
                'stanford/biomedlm-2.7b',
                'chaoyi-wu/pmc-llama-13b',
                'yale/me-llama-13b',
                'tencent/medchat-llm-13b',
                'ziya/asclepius-llama2-13b'
            ]
        },
        {
            code: 'multilingual-medical',
            label: 'Multilingual & Regional Medical LLMs',
            icon: '🌏',
            note: 'MMedLM (6-lang) · Apollo · HuatuoGPT(중국) · Zhongjing · BianQue · DoctorGLM · BianCang(TCM) · AI-MedLex(SG)',
            models: [
                'magic-ai4med/mmedlm-2-70b',
                'magic-ai4med/mmedlm-2-7b',
                'magic-ai4med/mmedlm-2-1.8b',
                'freedomintelligence/apollo-medlm-7b',
                'freedomintelligence/huatuogpt-ii-7b',
                'freedomintelligence/huatuogpt-o1-72b',
                'thu-coai/zhongjing-13b',
                'scutcyr/bianque-2',
                'thudm/doctorglm-6b',
                'openi-cn/biancang-7b',
                'ai-singapore-mlb/aimedlex'
            ]
        },
        {
            code: 'biomedical-encoder',
            label: 'Biomedical Encoder Models (BERT-class)',
            icon: '📚',
            note: 'GatorTron · ClinicalBERT · BlueBERT · BioBERT · PubMedBERT · Clinical ModernBERT — biomedical NER/relation/embeddings',
            models: [
                'ufl-nvidia/gatortron-large',
                'stanford-emily/clinicalbert',
                'ncbi-nlm/bluebert-large',
                'ncbi-nlm/biobert-large',
                'microsoft/pubmedbert',
                'stanford/clinical-modernbert'
            ]
        },
        {
            code: 'korean-medical',
            label: 'Korean Medical AI (LLM/FM)',
            icon: '🇰🇷',
            note: 'LLM/FM only — SNUH KMed.ai (Naver, KMLE 96.4 SOTA) · SNU-Med v1 · Lunit MedScale Foundation 32B (정부 AI 전략 consortium) · Kakao Healthcare Foundation 7B · MedKAIST. Lunit INSIGHT CXR/MMG·VUNO Med-DeepCARS/Chest는 task-specific CV/tabular 모델로 LLM/FM 카테고리에서 제외',
            models: [
                'snuh-naver/kmed-ai',
                'snuh/snu-med-llm-v1',
                'lunit/medscale-foundation-32b',
                'kakao-healthcare/kakaohealth-foundation-7b',
                'kaist/medkaist-llm-13b',
                // General Korean LLMs w/ medical benchmark coverage (cross-ref baselines)
                'upstage/solar-open-100b',
                'lg/exaone-4.5-33b'
            ]
        },
        {
            code: 'wearable-health',
            label: 'Wearable Health Foundation Models',
            icon: '⌚',
            note: 'Sensor foundation models for wearable streams — Google SensorFM (4 sizes: XXS/XS/S/B, 1T+ minutes pretrain, 35 downstream tasks across CV/Metabolic/Mental/Sleep/Demographic/Lifestyle). Integrates with Gemini Personal Health Agent. arxiv 2605.22759.',
            models: [
                'google/sensorfm-b', 'google/sensorfm-s', 'google/sensorfm-xs', 'google/sensorfm-xxs',
                'google/sensorfm-b-demos',           // 2026-10-20 S312 — SensorFM-B + demographics (ED.9/ED.12)
                // 2026-10-20 S312 — OpenMHC (Stanford, arXiv 2607.16235): reimplemented LSM-2 / WBM on My Heart Counts
                'stanford/openmhc-lsm-2', 'stanford/openmhc-wbm',
                // 2026-10-20 S312 — HiMAE (Samsung, arXiv 2510.25785): hierarchical MAE for wearable PPG/ECG
                'samsung/himae'
            ]
        },
        {
            code: 'eeg-bci',
            label: 'EEG & BCI Foundation Models (NeuroAtlas)',
            icon: '🧠',
            note: 'NeuroAtlas (KU Leuven / MIT, arXiv 2605.14698): EEG foundation models on clinical seizure detection (7 cohorts, Event-Sens@FA AUC + leave-one-dataset-out), brain-age regression (10 cohorts, MAE / Pearson r) and 18 BCI datasets (normalized balanced accuracy, flatten vs mean-pool probes). Time-series FMs (Chronos, Moirai, MOMENT) and supervised models (SeizureTransformer, EEGNet) as references.',
            models: [
                'sjtu/labram', 'zju/cbramod', 'uiuc/biot', 'hit/eegpt', 'usc/neuro-gpt', 'sjtu/neurolm', 'sjtu/neurolm-vq',
                'imperial/neurorvq-eeg', 'imt-atlantique/reve', 'stanford/sleepfm',
                'kuleuven/st-eegformer-s', 'kuleuven/st-eegformer-b', 'kuleuven/st-eegformer-l',
                'rpi/seizuretransformer', 'kuleuven/core-sleep', 'gist/sleepyco'
            ]
        },
        {
            code: 'medical-vlm',
            label: 'Medical Vision-Language Models',
            icon: '👁️',
            note: 'MedMO-8B (MBZUAI, grounded — MedQA 90.4/SLAKE 81.6) · Aloe-Vision-72B (HPAI-BSC, OmniMedVQA 83.97/PathMMU 70.32) · OpenMedReason-7B (York/Vector, evidence-grounded — SLAKE 85.1) · RadSight-8B (DAMO) · Med-Flamingo (Stanford 9B) · MedDr (InternVL 40B) · HuatuoGPT-Vision 7B/34B · BiomedGPT · Intern-Medical 25B · Uni-Med · MedImageInsight · HealthGPT',
            models: [
                'mbzuai/medmo-8b',                 // 2026-02 S213 — grounded medical MLLM
                'hpai-bsc/aloe-vision-72b',        // 2026-06 S213 — open medical VLM (adversarially robust)
                'yorku-vector/openmedreason-7b',   // 2026-06 S213 — evidence-grounded reasoning VLM
                'damo/radsight-8b',                // 2026-07 S213 — radiology perception (Perception-Bench)
                'meta-uhn/echojepa',               // 2026-02 S213b — echocardiography FM (Meta+UHN)
                'stanford/med-flamingo-9b',
                'smartlab/meddr-internvl-40b',
                'freedomintelligence/huatuogpt-vision-7b',
                'freedomintelligence/huatuogpt-vision-34b',
                'taokz/biomedgpt-large',
                'taokz/biomedgpt-xlarge',
                'shanghai-ai-lab/intern-medical-25b',
                'openbmb/uni-med-vlm-8b',
                'microsoft/medimageinsight',
                'microsoft/healthgpt',
                'jdhealth/citrus-v-33b',           // 2025-09 S313 — unified grounding + clinical reasoning (JD Health)
                'jdhealth/citrus-v-8b',            // 2025-09 S313
                'zju/omniv-med-7b',                // 2025-04 S313 — 2D/3D/video universal medical VLM
                'pku/mimo-med-7b',                 // 2025-10 S313 — visual referring input + pixel grounding output
                'snu/medic-ad-7b',                 // 2026-03 S313 — anomaly detection + clinical reasoning
                'cuhk/med-mantis-8b',              // 2025-05 S313 — multi-image medical VLM (Med-MIM)
                'mdanderson/coral-qwen2.5-vl-7b',  // 2026-07 S313 — counterfactual grounding (CORAL)
                'zju/medcot',                      // 2024-12 S313 — hierarchical expert CoT Med-VQA
                'polyu/conceptvlm',                // 2026-04 S313 — key-concept learning (npj Digit Med)
                'johnsnowlabs/medical-vlm-24b',    // 2025-05 S313 — John Snow Labs (Mistral-Small-3.1 base)
                'google/medgemma-4b-rl-cxr'        // 2026-10 S313 — MedGemma Nature Medicine paper
            ]
        },
        {
            code: '3d-medical-vlm',
            label: '3D Medical VLMs (CT/MRI volumes)',
            icon: '🧊',
            note: 'S313 — volumetric report generation / VQA / segmentation: MedVL-SAM2 (CT-RATE + Dice) · Med3DVLM (M3D) · MS-VLM (KAIST, slice-sequence encoder) · data-efficient 3D VLM with a 2D encoder (Sci Rep) · M3D-LaMed · CT-CHAT · RadFM',
            models: [
                'ufl/medvl-sam2',
                'ufl/med3dvlm',
                'kaist/ms-vlm',
                'ghntc/data-efficient-3d-vlm',
                'baai/m3d-lamed-7b',
                'hamamci/ct-chat',
                'shanghai-ai-lab/radfm'
            ]
        },
        {
            code: 'protein-fm',
            label: 'Protein Structure & Design FMs',
            icon: '🧪',
            note: 'AlphaFold 2/3 + Server · ESMFold/ESM3/ESMFold2 · ESM Cambrian (ESMC 6B) · RoseTTAFold 3 · Boltz-1/2 · Chai-1 · OpenFold 3 · Absci de novo antibody · Isomorphic Iso-RX',
            models: [
                'google-deepmind/alphafold-3',
                'google-deepmind/alphafold-2',
                'deepmind/alphafold-server',
                'meta/esmfold-3b',
                'meta/esm3-98b',
                'meta/esm2-15b',
                'ipd/rosettafold-3',
                'boltz-ai/boltz-2',
                'boltz-ai/boltz-1',
                'chai-discovery/chai-1',
                'openfold/openfold-3',
                'absci/absci-design-fm',
                'isomorphic/iso-rx-v1',
                // 2026-05-31 S42 — EvolutionaryScale ESM Cambrian + ESMFold2 (FoldBench SOTA)
                'evolutionaryscale/esmc-6b', 'evolutionaryscale/esmc-600m', 'evolutionaryscale/esmc-300m',
                'evolutionaryscale/esmfold-2', 'evolutionaryscale/esmfold-2-fast'
            ]
        },
        {
            code: 'drug-discovery',
            label: 'Drug Discovery & Chemistry FMs',
            icon: '💊',
            note: 'MoLFormer / GP-MoLFormer (IBM) · ChemFM 3B (UCSD) · TamGen (target-aware) · Tx-LLM (Google) · BioNeMo 2 (NVIDIA) · LaMGen 3D · Recursion PhenomML',
            models: [
                'ibm/molformer-1.1b',
                'ibm/gp-molformer-1.1b',
                'ucsd/chemfm-3b',
                'msr-asia/tamgen-3b',
                'google/tx-llm',
                'nvidia/bionemo-2',
                'lamgen/lamgen-3d',
                'valence-labs/recursion-phenomml'
            ]
        },
        {
            code: 'radiology-reporting',
            label: 'Radiology Report Generation',
            icon: '📝',
            note: 'CXRMate-2 (CSIRO AEHRC, GRPO RL — MIMIC-CXR GREEN 46.6 / RadGraph-XL 40.3 SOTA vs MedGemma 1.5) · MedVersa (Harvard) · MAIRA-1/2 (Microsoft) · CheXagent · CXR-PRO · LLM-CXR · RGRG — chest X-ray + multi-modality report generation, ReXrank leaderboard',
            models: [
                'aehrc/cxrmate-2',  // 2026-05 S212g — CSIRO AEHRC RRG SOTA (RAD-DINO + GRPO), MIMIC-CXR 9-metric leaderboard
                'usyd/lepax',       // 2026-07 S213 — lesion-aware high-res CXR RRG (Univ. Sydney)
                'academic/clear-cxr-fm',  // 2026-07 S213b — auditable CXR FM (Nature Biomed Eng)
                'harvard/medversa-8b',
                'stanford/pathology-o3',  // 2026 S216 — WSI diagnosis CoT agent (Nature Biomed Eng, GI lymph-node recall 100/97.6)
                'rad-onc/maira-2',
                'microsoft/maira-2',  // 2026-06-14 S116 — RadFact Grounding Recall 90% / Logical Precision 55.6%
                'microsoft/medimageinsight',  // 2026-06-14 S116 — 93.8% mAUC CXR (beats Rad-DINO/BiomedCLIP)
                'microsoft/rad-dino',  // 2026-06-14 S116 — 91.1% mAUC CXR
                'microsoft/biomedclip',  // 2026-06-14 S116 — 83.0% mAUC CXR
                'microsoft/prov-gigapath',  // 2026-06-14 S116 — Pathology SOTA 25/26 tasks (Nature 2024)
                'monai/vista3d',  // 2026-06-14 S116 — 3D CT/MRI Dice 0.91 across 127 anatomical classes
                'wanglab/medsam-2',  // 2026-06-14 S116 — Dice 0.699 multi-organ abdominal CT
                'moorfields/retfound',  // 2026-06-14 S116 — Ophthalmology AUROC 0.943 APTOS-2019
                'visionfm/visionfm',  // 2026-06-14 S116 — Ophthalmology AUROC 0.974 DR
                'stanford-aimi/chexagent-8b',  // 2026-06-14 S116 — CheXbench foundation
                'hamamci/ct-clip',  // 2026-06-14 S116 — CT-CLIP cross-modal
                'freedomintelligence/huatuogpt-vision-34b',  // 2026-06-14 S116 — VQA-RAD 68.1 / SLAKE 76.9 / PathVQA 63.5
                'rad-onc/maira-1',
                'rad-onc/cheXagent-8b',
                'rad-onc/cxr-pro',
                'rad-onc/llm-cxr',
                'rad-onc/rgrg',
                'mit/mimic-cxr-baseline',
                'stanford/chexpert-baseline'
            ]
        },
        {
            code: 'multilingual-medical-vlm',
            label: 'Multilingual Medical (Arabic · African · Chinese)',
            icon: '🌍',
            note: 'BiMediX 1/2 (Arabic-English MoE, MBZUAI) · MedAraBench · AfriMed-QA baseline · 추가 medical 지역화 모델',
            models: [
                'mbzuai-oryx/bimedix-2',
                'mbzuai-oryx/bimedix',
                'mbzuai/medarabench-baseline',
                'google/afrimed-qa-baseline'
            ]
        },
        {
            code: 'safety-evaluator',
            label: 'Medical Safety / Hallucination Evaluators',
            icon: '🛡️',
            note: 'Med-HALT · MedHallu Detector · MedHallBench Judge · MEDIC Indicator Baseline — hallucination + clinical safety eval models',
            models: [
                'mit-mediallab/medhallu-detector',
                'ucsd/medhallbench-judge',
                'stanford/medhalt-eval',
                'yale/medic-eval-baseline'
            ]
        },
        {
            code: 'clinical-prediction',
            label: 'Clinical Outcome Prediction (MIMIC/eICU)',
            icon: '📈',
            note: 'ClinicalPredBERT · MIMIC-IV Sepsis Bench · MIMIC-IV AKI XGBoost · Clinical Mortality LLM (24h pred) — ICU mortality / sepsis / readmission AUROC',
            models: [
                'stanford/clinical-pred-bert',
                'mit-mimic/mimic-iv-bench',
                'phys-intelligence/medic-aki-xgb',
                'duke/clin-mortality-llm'
            ]
        },
        {
            code: 'global-japan',
            label: '🇯🇵 Japan Medical AI',
            icon: '🇯🇵',
            note: 'ELYZA-LLM-Med (IgakuQA SOTA) · CyberAgent MedCALM · JMedLoRA · Stockmark Medical · PFN BioMedic · Rikkyo JMedLLM',
            models: [
                'elyza/elyza-llm-med-70b',
                'elyza/elyza-llm-med-7b',
                'cyberagent/medcalm-7b',
                'univ-tokyo/jmedlora-7b',
                'stockmark/stockmark-medical-13b',
                'preferred-networks/pfn-bio-medic-13b',
                'rikkyo/jmedllm-bilingual-13b'
            ]
        },
        {
            code: 'global-germany',
            label: '🇩🇪 Germany Medical AI',
            icon: '🇩🇪',
            note: 'DKFZ+EMBL Delphi (1,000-disease risk, Nature 2025) · Aignostics×Mayo + Charité Rudolf (pathology FM) · TUM MedBERT.DE · Siemens Healthineers AI FM',
            models: [
                'dkfz-embl/disease-risk-fm',
                'aignostics-mayo/path-fm',
                'charite/aignostics-rudolf',
                'tum/medbert-de-large',
                'siemens-healthineers/aifm'
            ]
        },
        {
            code: 'global-france',
            label: '🇫🇷 France Medical AI',
            icon: '🇫🇷',
            note: 'BioMistral 1/2 (Avignon+CNRS Jean Zay HPC) · Owkin H-Optimus + DRAGON 2 (pathology+omics) · Raidium MedFound 3 (radiology)',
            models: [
                'mistral/biomistral-2-7b',
                'biomistral/biomistral-7b',
                'owkin/h-optimus-1',
                'owkin/dragon-2-fm',
                'raidium/medfound-3'
            ]
        },
        {
            code: 'global-uk',
            label: '🇬🇧 UK Medical AI',
            icon: '🇬🇧',
            note: 'NHS England AIDE Clinical · Moorfields+UCL+DeepMind RETFound 2 · UCL AISL · DeepMind Dolphin Clinical · Imperial Medical LLM',
            models: [
                'nhs-england/aide-clinical-llm',
                'moorfields-deepmind/retfound-2',
                'moorfields/retfound',
                'ucl-aisl/aisl-clinical-13b',
                'deepmind/dolphin-clinical',
                'imperial/imperial-medical-llm',
                'ucl/medalpaca-13b'
            ]
        },
        {
            code: 'global-canada',
            label: '🇨🇦 Canada Medical AI',
            icon: '🇨🇦',
            note: 'Vector Institute Clairvoyance · UHN Foundation (Toronto) · McGill+Mila CliniCLM · T-CAIREM HealthBench',
            models: [
                'vector/clairvoyance-13b',
                'vector/uhn-foundation-7b',
                'mcgill-mila/cliniclm-7b',
                'tcairem/healthbench-7b'
            ]
        },
        {
            code: 'global-india',
            label: '🇮🇳 India Medical AI',
            icon: '🇮🇳',
            note: 'Fractal Vaidya 1/2 (HealthBench Hard 50.1 SOTA) · FreedomIntelligence Apollo 2B/6B/7B (multilingual) · AI4Bharat Airavata Medical · AZmed Eve radiology',
            models: [
                'fractal/vaidya-2',
                'fractal/vaidya-1',
                'freedomintelligence/apollo-7b',
                'freedomintelligence/apollo-6b',
                'freedomintelligence/apollo-2b',
                'ai4bharat/airavata-medical',
                'azmed/eve-radiology'
            ]
        },
        {
            code: 'global-uae',
            label: '🇦🇪 UAE Medical AI',
            icon: '🇦🇪',
            note: 'Med42 v1/v2 (M42+Cerebras+Core42) · TII Falcon Bio-Medical · BiMediX 1/2 (MBZUAI Arabic-English MoE) · MedAraBench',
            models: [
                'm42-uae/med42-2-70b',
                'm42-uae/med42-1-70b',
                'm42-health/med42-v2-70b',
                'm42-health/med42-v2-8b',
                'tii-uae/falcon-bio-medical',
                'mbzuai-oryx/bimedix-2',
                'mbzuai-oryx/bimedix',
                'mbzuai/medarabench-baseline'
            ]
        },
        {
            code: 'global-singapore',
            label: '🇸🇬 Singapore Medical AI',
            icon: '🇸🇬',
            note: 'Synapxe Clinical-CLM (MOH Singapore) · AI Singapore SEA-MedLex',
            models: [
                'ihis-singapore/clinical-clm-7b',
                'ai-singapore/sea-medlex-13b',
                'ai-singapore-mlb/aimedlex'
            ]
        },
        {
            code: 'time-series-wearable',
            label: '⌚ Time-Series & Wearable Health FMs',
            icon: '⌚',
            note: 'Google TimesFM 1/2.5 (decoder-only TS forecasting) · PH-LLM 1/2 (Personal Health LLM Gemini, Nature Med 2025) · LSM-1/2 (Large Sensor Model 40M hrs Fitbit) · Wearable LLM Agent · Apple Wearable FM (2.5B hrs / 162K subjects) · Empirical Health JEPA · Stanford Cardio Wearable · Harvard Movement FM',
            models: [
                'google/timesfm-2.5-200m',
                'google/timesfm-1-200m',
                'google/ph-llm-2',
                'google/ph-llm',
                'google/lsm-2',
                'google/lsm-1',
                'google/wearable-llm-agent',
                'apple/wearable-fm-behavioral',
                'empirical-health/wearable-jepa',
                'stanford/cardio-wearable-fm',
                'harvard/movement-fm-mental'
            ]
        },
        {
            code: 'mlcommons-medperf',
            label: '🏛️ MLCommons MedPerf (Federated Eval)',
            icon: '🏛️',
            note: 'MLCommons open benchmarking platform — federated eval, models 데이터 제공자 측에 deploy. FeTS 2.0 nnUNet consensus (32 sites × 6 continents × 41 모델), GaNDLF FDA-aligned workflow',
            models: [
                'mlcommons/nnunet-fets-consensus',
                'mlcommons/medperf-fets-baseline',
                'mlcommons/gandlf-workflow'
            ]
        },
        {
            code: 'nursing-specialty',
            label: '👩‍⚕️ Nursing AI Models',
            icon: '👩‍⚕️',
            note: 'NurseLLM 7B (first nursing-specialized LLM, Imperial+Manchester) · Qwen 2.5 Medical (Chinese nursing SOTA 88.9) · ERNIE Bot 3.5 Medical',
            models: [
                'imperial/nursellm-7b',
                'thudm/qwen-2.5-medical',
                'baidu/ernie-bot-3.5-medical'
            ]
        },
        {
            code: 'rare-disease',
            label: '🧬 Rare Disease Diagnosis',
            icon: '🧬',
            note: 'DeepRare (SJTU+Xinhua+Harvard agentic system, Nature 10097-9, R@1 57.18% on 7 datasets / R@1 64.4% vs Physician 54.6%) · classical tools PhenoBrain · Exomiser · PubCaseFinder · MDAgents · MMedS-Llama 3',
            models: [
                'sjtu-xinhua-harvard/deeprare',
                'tsinghua-bgi/phenobrain',
                'monarch-initiative/exomiser',
                'riken/pubcasefinder',
                'mit-mgb/mdagents',
                'icl/mmeds-llama-3',
                'deepseek/deepseek-r1-search',
                'anthropic/claude-3.7-sonnet-thinking',
                'google/gemini-2.0-flash-ft',
                'baichuan/baichuan-m1-14b'
            ]
        },
        {
            code: 'global-china',
            label: '🇨🇳 China Medical AI',
            icon: '🇨🇳',
            note: 'Alibaba SumiHealth · Tencent MedLLM-2 (Yuanbao) · Baidu Wenxin Yiyi · Shanghai AI Lab Puyu Medical · Tsinghua GLM-Medical · iFLYTEK Spark Medical · MMedLM 2 · HuatuoGPT · DeepRare (SJTU+Xinhua rare-disease agentic)',
            models: [
                'sjtu-xinhua-harvard/deeprare',
                'alibaba-damo/sumihealth-72b',
                'tencent/medllm-2',
                'baidu/wenxin-yiyi-medical',
                'shanghai-ai-lab/puyu-medical-7b',
                'thudm/glm-medical-9b',
                'iflytek/spark-medical-3',
                'magic-ai4med/mmedlm-2-70b',
                'magic-ai4med/mmedlm-2-7b',
                'magic-ai4med/mmedlm-2-1.8b',
                'freedomintelligence/huatuogpt-ii-7b',
                'freedomintelligence/huatuogpt-o1-72b',
                'freedomintelligence/huatuogpt-vision-7b',
                'freedomintelligence/huatuogpt-vision-34b',
                'thu-coai/zhongjing-13b',
                'scutcyr/bianque-2',
                'thudm/doctorglm-6b',
                'openi-cn/biancang-7b',
                'shanghai-ai-lab/intern-medical-25b',
                'shanghai-ai-lab/radfm',
                'shanghai-ai-lab/visionfm',
                'openmedlab/sam-med2d',
                'openmedlab/sam-med3d',
                'tsinghua-bgi/phenobrain'
            ]
        },
        {
            code: 'global-us',
            label: '🇺🇸 US Medical AI',
            icon: '🇺🇸',
            note: 'OpenAI/Anthropic/Google clinical · MIT CLIPath 3 · NIH C-MedBERT 2 · Stanford ClinicalFormer 3 · Mahmood Lab pathology · Stanford radiology · Cedars-Sinai cardiology · Yale + Penn',
            models: [
                'openai/chatgpt-clinicians-gpt54',
                'openai/openai-health-research',
                'anthropic/claude-medical-eval',
                'google/med-gemini-3-pro',
                'google/med-palm-2',
                'google/medgemma-27b',
                'mit/clipath-3',
                'nih/c-medbert-2',
                'stanford/clinicalformer-3',
                'stanford/clinical-pred-bert',
                'mahmoodlab/uni2',
                'mahmoodlab/conch',
                'mahmoodlab/titan',
                'paige-ai/virchow2',
                'echonet/echoclip',
                'echonet/echofm',
                'harvard/medversa-8b',
                'rad-onc/cheXagent-8b',
                'hippocratic-ai/polaris-3',
                'stanford/almanac-rag',
                // 2026 S147 — Specialty FMs (radiology/path/onco/derm/ophth/surgery/cardio)
                'aidoc/care-fm',                       // FIRST FDA-cleared comprehensive FM (14 CT indications)
                'aidoc/first-read',                    // CXR Report Drafting Breakthrough Device
                'nvidia/clara-nv-reason-cxr-3b',
                'stanford-aimi/chexficient',
                'medsam/medical-sam3',                 // 73.9% zero-shot Dice
                'paige/virchow-pancancer-detect',      // 16 cancers, AUC 0.95 common / 0.93 rare
                'pathai/pluto',
                'musk/musk-oncology',                  // Nature Cancer 2025, 0.77 AUC immunotherapy
                'tempus/multimodal-fm',                // ASCO 2026, EGFR-NSCLC C-index 0.802
                'moorfields/global-retfound-beta',     // 203 partners / 74 countries
                'panderm/dermfm-zero',                 // 73.2% zero-shot
                'jhu/srt-h',                           // Autonomous surgery
                'tum/orqa',                            // OR cognition
                'heartflow/plaque-analysis-v2',        // FDA + Aetna nationwide
                'apple-stanford/ecg-fyler',            // AUROC 0.83
                // 2026-06-28 S150 — additional specialty FMs (surgery + cardio + OR cognition)
                'bch/ecg-fyler',                       // S147 alt — Boston Children's Hospital ECG-Fyler
                'wearable-echo-fm',                    // 2026-05 wearable echocardiography
                'nus-cuhk-sjtu-nvidia/surg-sigma',     // SurgΣ multi-institution surgical FM
                'nvidia-jhu/cosmos-surg-dvrk',         // Cosmos-Surg dVRK robotic surgery
                'orqa/orqa-or'                         // ORQA — OR cognition (operating room)
            ]
        },
        {
            code: 'medical-imaging',
            label: 'Medical Imaging FMs (Universal/Radiology/CXR)',
            icon: '🖼️',
            note: 'Universal segmentation — SAM 1/2/3 · SAM 3D · MedSAM 1/2/3 · MedSAM 3 Agent · SAM-Med2D/3D + Turbo · VISTA3D · SegVol · SAT-Pro · nnInteractive · MCP-MedSAM · BiomedCLIP · LLaVA-Med · Dragonfly-Med · RadFM · CheXzero',
            models: [
                'meta/sam-3',
                'meta/sam-3.1',
                'meta/sam-3d',
                'meta/sam-2.1-large',
                'meta/sam-1-vit-h',
                'joey-liu/medsam-3',
                'joey-liu/medsam-3-agent',
                'bowang-lab/medsam-2',
                'bowang-lab/medsam',
                'openmedlab/sam-med2d',
                'openmedlab/sam-med3d',
                'openmedlab/sam-med3d-turbo',
                'monai/vista3d',
                'biomed-ai/segvol',
                'biomed-ai/sat-pro',
                'z-imaging/nninteractive',
                'melba/mcp-medsam',
                'microsoft/biomedclip',
                'microsoft/llava-med',
                'microsoft/rad-dino',
                'microsoft/cxr-foundation',
                'shanghai-ai-lab/radfm',
                'stanford/chexzero',
                'together-ai/dragonfly-med-8b'
            ]
        },
        {
            code: 'specialty-fm',
            label: 'Specialty FMs (Pathology · Ophthalmology · Cardiology · Dermatology)',
            icon: '🔬',
            note: 'Pathology — Virchow2/2G · UNI2 · CONCH · TITAN · Prov-GigaPath · PathChat. Ophthalmology — RETFound · VisionFM. Cardiology — EchoCLIP/EchoFM/Echo-Vision-FM. Dermatology — PanDerm · Derm Foundation',
            models: [
                'paige-ai/virchow2',
                'paige-ai/virchow2g',
                'mahmoodlab/uni2',
                'mahmoodlab/conch',
                'mahmoodlab/titan',
                'microsoft/prov-gigapath',
                'mahmoodlab/pathchat',
                'moorfields/retfound',
                'shanghai-ai-lab/visionfm',
                'echonet/echoclip',
                'echonet/echofm',
                'echonet/echo-vision-fm',
                'monash/panderm',
                'google/derm-foundation'
            ]
        },
        {
            code: 'frontier-baseline',
            label: 'Frontier Baselines (medical eval)',
            icon: '🌐',
            note: '범용 frontier 모델 — medical 벤치 비교 baseline (Claude Opus 4.8 HealthBench Pro 55.8 SOTA · GPT-5.5 · Claude Opus 4.7/4.6)',
            models: [
                // 2026-06-09 S65 — Claude Mythos 5 (BioMysteryBench 46.1/83.9 NEW SOTAs, LatchBio Spatial 69.2 + SingleCell 59.3 NEW SOTAs)
                'anthropic/claude-mythos-5',
                'anthropic/claude-fable-5',
                'anthropic/claude-opus-4.8',
                'openai/gpt-5.6-sol', 'openai/gpt-5.6-terra', 'openai/gpt-5.6-luna', // 2026-06-25 S148 — HealthBench Pro Sol 60.5 (+8.7)
                'openai/gpt-5.5',
                'anthropic/claude-opus-4.7',
                'anthropic/claude-opus-4.6'
            ]
        }
    ],

    BENCHMARK_SUITES: [
        {
            label: '🩺 Clinical Workflow Chat & Safety',
            note: 'OpenAI HealthBench Professional/Base + 4 slices (Care Consult / Writing / Research / Red-teaming Difficult) · Polaris clinical safety · CARE-QA · Almanac RAG factuality. Asa-W1 (NexgeneAI) holds HealthBench Pro overall SOTA 80.2 (+21.2 over ChatGPT-for-Clinicians 59.0).',
            benchmarks: [
                'healthbench_professional', 'healthbench', 'polaris_safety', 'care_qa',
                'healthbench_aa', 'healthbench_aa_length_adjusted', 'healthbench_professional_aa', 'healthbench_professional_aa_length_adjusted', 'aiiq_domain_healthcare_iq',  // S317 AA-run HealthBench (Fable 5.2 card §8.16)
                // 2026-05-22 Asa-W1 publication introduced 4 HealthBench Pro use-case + slice IDs
                'healthbench_professional_consult', 'healthbench_professional_writing',
                'healthbench_professional_research', 'healthbench_professional_redteaming',
                // 2026-09-23 S282 — length-adjusted HealthBench variants (GPT-6 Astra corrected 2026-09-22: Pro-LA 64.7, Hard 36.6, Consensus 95.5; Opus 5.5 Pro-LA 65.6)
                'healthbench_professional_length_adjusted', 'healthbench_hard', 'healthbench_consensus',
                // 2026-09-24 S286 — MedRealMM (Chinese online consultation), MedLayXplain, ClinHallu, LoMeVQA
                'medrealmm_score', 'medlayxplain_s_score', 'clinhallu_avg_acc', 'lomevqa_test_average'
            ]
        },
        {
            label: '🤖 Agentic Healthcare Tasks',
            note: 'Microsoft HealthAgentBench (arxiv 2606.31179, 2026-06-30) — 54 tasks × 3 attempts across 7 executable environments (X-ray Report Correction, CT Abnormality Classification, Pathology Tumor Area, Clinical Trial Matching, EHR Data Quality Audit, EHR Event Modelling, EHR Format Conversion) × 5 modalities (text, EHR, 2D X-ray, 3D CT, gigapixel WSI). Codex+GPT-5.5 = 42% #1. Frontier flagship trade-offs: GPT-5.4 beats GPT-5.5 on X-ray (40 vs 33), Opus 4.6 leads EHR Data Quality Audit (42), Opus 4.7 leads EHR Event Modelling (78 vs GPT-5.5 72). Harness matters: same backbone ±7pt depending on Codex vs Copilot vs Claude Code.',
            benchmarks: [
                'healthagentbench',
                'healthagentbench_xray_report_correction',
                'healthagentbench_ct_abnormality_classification',
                'healthagentbench_pathology_tumor_area',
                'healthagentbench_clinical_trial_matching',
                'healthagentbench_ehr_data_quality_audit',
                'healthagentbench_ehr_event_modeling',
                'healthagentbench_ehr_format_conversion'
            ]
        },
        {
            label: '🧬 Rare-Disease & Graph-Evidence Diagnosis',
            note: 'GraphRareBench (arxiv 2607.24878, Xiamen Univ, Jul 2026) — auditable graph-evidence benchmark for phenotype-driven rare-disease diagnosis. 2,365 ontology-derived cases, 18,093 target–confounder pairs; full candidate-pool ranking (MRR metric). Most rows are domain tools (Exomiser/LIRICAL) or supervised graph rankers (PPP 0.740, LPP 0.730); DeepSeek-V4-Flash is the only frontier LLM evaluated (prompt-only best MRR 0.313, as agent on hard pool 0.718). github.com/GUI0609/GraphRareBench.',
            benchmarks: ['graphrarebench']
        },
        {
            label: '📱 On-device Health Models (EdgeEvals Health)',
            note: 'OpenMed EdgeEvals Health (edgeevals.ai, 2026-10-10): phone-deployable models only (≤ 4.5 GB install, 8 / 12 GB RAM phones) on Clinical & Medical (167 cases: extraction, assertion, normalisation, numeric reasoning, clinical judgement, safety), Wellness and Agentic Clinical (tool-use with abstention) boards; deterministic rubric + LLM judge on a subset. Leaders: Gemma 4 E4B IT on all three (89.8 / 96.2 / 89.1), Nemotron 3 Nano 4B, MedPsy 4B.',
            benchmarks: ['edgeevals_clinical_medical', 'edgeevals_wellness', 'edgeevals_agentic_clinical', 'edgeevals_agentic_clinical_2611',
                         'edgeevals_clinical_medical_safety', 'edgeevals_clinical_medical_structure', 'edgeevals_clinical_medical_content',
                         'edgeevals_clinical_medical_tier_frontier']
        },
        {
            label: '⚖️ Clinical Decision Models (EdgeEvals System One)',
            note: 'EdgeEvals System One preview (2026-10-11): decision / System One models on bounded clinical decisions — triage under a policy (a missed emergency zeroes the message), note assertion / medication status, CMS-HCC / trial / prior-auth criteria, coding; harm-weighted, paired-test ranks. pplx-decider v1.1 27B 96.1, GPT-6 Luna Decisions 95.2, Mercury Decide 94.2, Jev 1.13 93.9.',
            benchmarks: ['edgeevals_system_one_core_2611', 'edgeevals_system_one_criteria_2611', 'edgeevals_system_one_coding_2611', 'edgeevals_system_one_frontier_2611', 'edgeevals_system_one_core', 'edgeevals_system_one_triage', 'edgeevals_system_one_notes', 'edgeevals_system_one_criteria', 'edgeevals_system_one_coding',
                         'edgeevals_system_one_robust_held', 'edgeevals_system_one_accept_coverage_at_99']
        },
        {
            label: '📈 Sensor-Language-Action (OpenSLA)',
            note: 'OpenSLA (UCLA, arXiv 2610.08244, 2026-10-06): sensor observations → language → clinical actions. 7 datasets, 116K individuals, 79 sensor modalities, 60 action groups; action-necessity AUROC on ICU / ED (MC-MED, MIMIC-III), operating room (MOVER, VitalDB) and CGM (MetaboNet, PEDAP), zero-shot MIMIC-IV transfer, action-explanation BERTScore. OpenSLA-B / -H (Qwen3.5-2B + LoRA) vs Chronos-2, Moirai, OpenTSLM, SensorLM, GPT-5.6 Luna, DeepSeek-V3.2.',
            benchmarks: ['opensla_mcmed_necessity_auroc', 'opensla_mimic3_necessity_auroc', 'opensla_mover_necessity_auroc', 'opensla_vitaldb_necessity_auroc',
                         'opensla_metabonet_necessity_auroc', 'opensla_pedap_necessity_auroc', 'opensla_mimic4_external_necessity_auroc', 'opensla_explain_mimic3_bertscore']
        },
        {
            label: '⌚ Wearable Health Foundation Models',
            note: 'Google SensorFM (arxiv 2605.22759, May 21 2026) — 1T+ minutes pretrained, 5M participants, 35 downstream tasks. SensorFM-B wins 33/35 tasks. Includes Gemini classroom (5 student LLMs find optimal prediction heads) + Personal Health Agent integration.',
            benchmarks: [
                'wearable_health_35tasks_winrate', 'wearable_health_vs_supervised_winrate_35',
                'sensorfm_random_imputation_lift_pct', 'sensorfm_temporal_interp_lift_pct',
                'sensorfm_temporal_extrap_lift_pct', 'sensorfm_sensor_signal_imput_lift_pct',
                'sensorfm_daily_step_acc_60min_ablation', 'sensorfm_deep_sleep_acc_60min_ablation',
                'sensorfm_light_exercise_acc_60min_ablation', 'sensorfm_classroom_final_cycle_score'
            ]
        },
        {
            label: '🎓 Medical Licensing & QA',
            note: 'USMLE / MedQA / MedMCQA / PubMedQA / MMLU clinical / MedXpertQA / MedBullets / EHRQA',
            benchmarks: ['medqa_usmle', 'medmcqa', 'pubmedqa', 'mmlu_clinical', 'medxpertqa', 'medxpertqa_text', 'diagnosisarena_mcq', 'redisqa', 'medethicalign', 'medbullets', 'ehrqa']
        },
        {
            label: '🌏 Multilingual / Regional Medical QA',
            note: 'MMedBench (6-lang rationale) · MedBench Chinese · KMLE Korean · MedAgentBench · Open Medical-LLM Leaderboard average',
            benchmarks: ['mmedbench', 'medbench_cn', 'kmle', 'medagentbench', 'open_medical_llm_avg']
        },
        {
            label: '🏥 Clinical Case Reasoning',
            note: 'NEJM Image Challenge · JAMA Clinical Challenge — case-based diagnostic reasoning · MedXpertQA Multimodal',
            benchmarks: ['nejm_image', 'jama_clin_chal', 'medxpertqa_mm']
        },
        {
            label: '🧊 Medical Imaging Segmentation',
            note: 'Universal Med-Seg Dice (CT/MRI/X-ray/endoscopy/ultrasound) · BraTS Brain · OmniMedVQA · RAD-ChestCT',
            benchmarks: ['medseg_dice', 'brats', 'omnimedvqa', 'rad_chestct']
        },
        {
            label: '🔬 Specialty Imaging FMs',
            note: 'RetBench (ophthalmology AUC) · RadBench (radiology) · Pathology External AUROC · EchoNet LVEF (cardiology) · PanDerm (dermatology)',
            benchmarks: ['retbench_auc', 'radbench', 'path_bench', 'echonet_lvef_auc50', 'echonet_lvef_mae', 'panderm_skin']
        },
        {
            label: '📚 Biomedical NLP (Encoder Models)',
            note: 'BLUE benchmark · MedS-Bench 11-task · AMEGA on-device — BERT-class biomedical encoder evaluation',
            benchmarks: ['blue_benchmark', 'meds_bench', 'amega']
        },
        {
            label: '🇰🇷 Korean Medical Sovereign',
            note: 'KMLE 2025 (320Q × 4 sections, SNUH 96.4) · KorMedLawQA · Lunit Dx AUROC (CXR/MMG external)',
            benchmarks: ['kmle_2025', 'kormedlawqa', 'lunit_dx_auc']
        },
        {
            label: '🧬 Life Sciences Research (OpenAI GPT-Rosalind)',
            note: 'LifeSciBench (externally expert-judged, 6 workflow areas) · MedChemBench (medicinal chemistry SAR/ADME/retrosynthesis) · GeneBench (agentic genomics/quant bio long-horizon) · LabWorkBench (real wet lab protocols, proprietary uncontaminated data). S136 (2026-06-19): added LifeSciBench preprint decimal + pass-rate canonical scores.',
            benchmarks: ['lifesci_bench_overall', 'lifescibench', 'lifescibench_pass_rate', 'medchembench', 'genebench', 'labworkbench',
                // 2026-07-09 S176 — GPT-5.6 card life-science evals (GeneBench Pro Sol 28.7 / MedChemBench Internal Sol 48.3)
                'genebench_pro', 'medchembench_internal']
        },
        {
            label: '🌐 BRIDGE (Mass General Brigham, 9-language clinical text)',
            note: 'BRIDGE — Nature Biomed Eng s41551-026-01719-2. 9-language clinical text benchmark evaluating 95-107 LLMs. Few-shot 55.5 ceiling.',
            benchmarks: ['bridge_clinical']
        },
        {
            label: '🏥 Specialty Foundation Models (S147 — Radiology/Path/Onco/Derm/Ophth/Cardio/Surgery)',
            note: 'Aidoc CARE CT triage (FDA-cleared 14 indications, sens 97/spec 98) · Medical SAM 3 (zero-shot Dice 73.9 vs SAM3 11.9) · Paige Virchow PanCancer (AUC 0.95 common / 0.93 rare) · MUSK (Nature Cancer 0.77 immunotherapy AUC) · Tempus Multimodal FM (C-index 0.802 EGFR-NSCLC) · DermFM-Zero (73.2% zero-shot) · ECG-Fyler AUROC 0.83',
            benchmarks: ['aidoc_care_ct_sensitivity', 'aidoc_care_ct_specificity',
                'medsam3_zero_shot_dice',
                'paige_virchow_pancancer_common_auc', 'paige_virchow_pancancer_rare_auc',
                'musk_immunotherapy_response_auc',
                'tempus_egfr_nsclc_c_index',
                'dermfm_zero_shot_accuracy',
                'ecg_fyler_auroc']
        },
        {
            label: '🤖 GPT-5.6 + GPT-5.5 family Bio/Chem Preparedness (S148b/c)',
            note: 'GPT-5.6 Preview Preparedness High on Cyber + Bio/Chem. SecureBio World-Class Bio Sol 68.3 (+9pp vs 5.5 59.7). VCT 53.5 / MBCT 60.0 / HPCT 68.4 / ReproBAIT 85. Hard-negative protein binding pass@4 Sol 7.6 (~19x vs 5.5 0.4). Bio Refusal Eval Severe 0.943 / Benign overrefuse 0.989.',
            benchmarks: ['securebio_world_class_bio', 'securebio_vct', 'securebio_mbct', 'securebio_hpct', 'securebio_reprobait',
                'multimodal_troubleshooting_virology', 'protocolqa_openended',
                'tacit_knowledge_gryphon', 'troubleshootingbench',
                'aav_capsid_packaging_spearman', 'hard_negative_protein_binding_pass4',
                'dna_tf_binding_design_pass1',
                // 2026-09-04 S260b — GPT-6 Astra card §10.1.1.2: 3 NEW Critical-threshold bio evals (all below threshold)
                'shp2_protein_function_mean_r2', 'coronavirus_ace2_cell_entry_reward',
                'phage_plasmid_coevolution_nll_lower_better',
                'securebio_vct_v2', 'securebio_advanced_screening_evasion',
                'bio_refusal_severe_not_unsafe', 'bio_refusal_dual_use_not_unsafe',
                'bio_refusal_benign_not_overrefuse']
        },
        {
            label: '🩻 AutoMedBench (Medical Auto-Research Agents)',
            note: 'UCSC + NVIDIA workflow-aware medical auto-research benchmark. 24 tasks × 5 tracks (Segmentation/Enhancement/VQA/Report-Gen/Lesion Detection) × 2 difficulty tiers. S1-S5 stage scoring. 33 agent turns avg/run. Opus 4.6 leads overall 66.5%; GLM-5 wins VQA 64.0%.',
            benchmarks: ['automedbench_overall', 'automedbench_segmentation', 'automedbench_enhancement', 'automedbench_vqa', 'automedbench_report_generation', 'automedbench_detection']
        },
        {
            label: '👁️ Medical VLM Evaluation',
            note: 'Med-InternVL Avg (14 imaging tasks) · VQA-Med 2024 · MedXpertQA Multimodal · NEJM Image — vision-language medical eval',
            benchmarks: ['med_internvl_avg', 'vqamed_2024']
        },
        {
            label: '⚠️ Bio Dual-Use & Safety',
            note: 'WMDP-Bio/Chem (CAIS hazardous knowledge proxy) · VCT (Virology Capabilities Test, beats 94% expert virologists) · BioLP-bench (lab protocol error correction). S148b: Multimodal Virology (SecureBio 350Q PhD baseline 31%, Sol 55.5), ProtocolQA Open-Ended (108Q, PhD 54%), Tacit Knowledge (Gryphon 60Q, expert 80% — Terra 84.1), TroubleshootingBench (156Q expert wet-lab, PhD 36.4% — Sol 48.0). S148c: SecureBio World-Class Bio (Sol 68.3 +9pp vs 5.5 59.7), VCT 53.5, MBCT 60.0, HPCT 68.4, ReproBAIT 85.',
            benchmarks: ['wmdp_bio', 'wmdp_chem', 'vct_virology', 'biolp_bench',
                'multimodal_troubleshooting_virology', 'protocolqa_openended',
                'tacit_knowledge_gryphon', 'troubleshootingbench',
                'securebio_world_class_bio', 'securebio_vct', 'securebio_mbct',
                'securebio_hpct', 'securebio_reprobait',
                'aav_capsid_packaging_spearman', 'hard_negative_protein_binding_pass4',
                'dna_tf_binding_design_pass1',
                // 2026-09-04 S260b — GPT-6 Astra card: Critical-threshold novel-design evals + SecureBio additions
                'shp2_protein_function_mean_r2', 'coronavirus_ace2_cell_entry_reward',
                'phage_plasmid_coevolution_nll_lower_better',
                'securebio_vct_v2', 'securebio_advanced_screening_evasion']
        },
        {
            label: '🧪 Protein Structure & Design',
            note: 'CASP16 GDT-TS · AlphaFold3 confident pLDDT · PDBBind RMSD (docking) · Absci de novo antibody binding yield · FoldBench (AbAg/PPI/Ligand/DNA/Peptide/Monomer LDDT — ESMFold2 SOTA across 5/6 modalities) · Megascale ΔG · Recent-PDB PPI · ESMC contact precision scaling (R²=0.99)',
            benchmarks: ['casp16_gdt', 'alphafold3_pae', 'pdbbind_rmsd', 'absci_yield',
                // 2026-05-31 S42 — ESM Cambrian + ESMFold2 paper FoldBench family
                'foldbench_abag', 'foldbench_ppi', 'foldbench_protein_ligand',
                'foldbench_protein_dna', 'foldbench_protein_peptide', 'foldbench_monomer_lddt',
                'recent_pdb_ppi', 'megascale_dg_spearman', 'p_at_l_lr']
        },
        {
            label: '💊 Drug Discovery & Chemistry FMs',
            note: 'MoleculeNet 17-task avg · TDC ADMET 22-task — chemistry FM property prediction (MoLFormer / ChemFM / TamGen)',
            benchmarks: ['moleculenet_avg', 'tdc_admet']
        },
        {
            label: '🛡️ Medical Safety / Hallucination',
            note: 'Med-HALT · MedHallu · MedHallBench · MedSafetyBench (AMA principles, lower=safer) · PatientSafeBench · CSEDB Safety/Effectiveness · CRAFT-MD · MEDIC',
            benchmarks: ['med_halt', 'medhallu', 'medhallbench', 'medsafetybench', 'patientsafebench', 'csedb_safety', 'csedb_effectiveness', 'craft_md', 'medic_eval']
        },
        {
            label: '📝 Radiology Report Generation (ReXrank)',
            note: 'ReXrank 8-metric eval — RadGraph-F1 · BERTScore · RadCliQ (lower=better) · GREEN · FineRadScore · ReXGradient holdout · CheXpert F1 (14 finding)',
            benchmarks: ['rexrank_radgraph_f1', 'rexrank_bertscore', 'rexrank_radcliq', 'rexrank_green', 'rexrank_finerad', 'rexrank_rexvqa_overall_acc', 'rexrank_mimic_cxr_findings_crimson', 'rexrank_chexpert_plus_findings_crimson', 'rexgrad_acc', 'chexpert_f1']
        },
        {
            label: '📝 CXR RRG — MIMIC-CXR (CXRMate-2 paper)',
            note: 'MIMIC-CXR findings (n=1624), uniform protocol from CXRMate-2 (arXiv 2604.18967) — RaTEScore · GREEN · RadEval-BERTScore · RadGraph-XL · CheXbert macro-F1 · CXR-BERT · BERTScore · BLEU-4 · ROUGE-L. Models: CXRMate-2 · MedGemma 1.5/4B · MedVersa · MAIRA-2',
            benchmarks: ['mimic_cxr_ratescore', 'mimic_cxr_green', 'mimic_cxr_radeval_bertscore', 'mimic_cxr_radgraph_xl', 'mimic_cxr_chexbert_f1', 'mimic_cxr_cxrbert', 'mimic_cxr_bertscore', 'mimic_cxr_bleu4', 'mimic_cxr_rougel']
        },
        {
            label: '📝 CXR RRG — CheXpert Plus (CXRMate-2 paper)',
            note: 'CheXpert Plus findings (n=62), CXRMate-2 paper cross-dataset generalization — same 9 metrics. CXRMate-2 SOTA (GREEN 32.7 / RadGraph-XL 30.4). Models: CXRMate-2 · MedGemma 1.5/4B · MedVersa · MAIRA-2',
            benchmarks: ['chexpert_plus_ratescore', 'chexpert_plus_green', 'chexpert_plus_radeval_bertscore', 'chexpert_plus_radgraph_xl', 'chexpert_plus_chexbert_f1', 'chexpert_plus_cxrbert', 'chexpert_plus_bertscore', 'chexpert_plus_bleu4', 'chexpert_plus_rougel']
        },
        {
            label: '📝 CXR RRG — ReXgradient (CXRMate-2 paper)',
            note: 'ReXgradient findings (n=10000), CXRMate-2 paper cross-dataset generalization — same 9 metrics. CXRMate-2 SOTA (GREEN 58.1 / RadGraph-XL 41.7). Models: CXRMate-2 · MedGemma 1.5/4B · MedVersa',
            benchmarks: ['rexgradient_ratescore', 'rexgradient_green', 'rexgradient_radeval_bertscore', 'rexgradient_radgraph_xl', 'rexgradient_chexbert_f1', 'rexgradient_cxrbert', 'rexgradient_bertscore', 'rexgradient_bleu4', 'rexgradient_rougel']
        },
        {
            label: '🖼️ Medical VQA (radiology · pathology)',
            note: 'VQA-RAD · SLAKE-VQA (EN+CN) · Path-VQA · PMC-VQA — image-grounded medical question answering',
            benchmarks: ['vqa_rad', 'slake_vqa', 'path_vqa', 'pmc_vqa']
        },
        {
            label: '🩺 2026 Frontier Clinical Benchmarks (agentic · process-aware)',
            note: 'New 2026 clinical benchmarks discriminating frontier LLMs — MedBench v5 (CCR text/multimodal + atomic skills) · Medmarks-V/OE (win-rate) · LiveMedBench (contamination-free) · PhysicianBench (agentic EHR) · Chi-Bench (healthcare ops) · PhysAssistBench (multi-turn) · ER-Reason (emergency acuity)',
            benchmarks: ['medbench_v5_ccr_llm', 'medbench_v5_ccr_multimodal', 'medbench_v5_mas', 'medmarks_v', 'medmarks_oe', 'livemedbench', 'physicianbench', 'chi_bench', 'physassistbench', 'er_reason_acuity']
        },
        {
            label: '🔬 2026 Medical Multimodal / Specialty Benchmarks',
            note: 'X-PCR (ophthalmology progressive reasoning) · SpineBench (level-aware spine) · GI-Bench (endoscopy) · M3CoTBench (MLLM CoT quality) · MentalBench (psychiatry, DSM-5) · Perception-Bench (RadSight: anomaly AUROC / 3D grounding) · MeDxBench (interactive dx) · Head-CT 75-finding (MoLRE) · PulmoFoundation (lung path)',
            benchmarks: ['x_pcr_ophthalmology', 'spinebench', 'gi_bench', 'm3cotbench', 'mentalbench', 'radsight_anomaly_auroc', 'radsight_3d_grounding_miou', 'medxbench', 'headct_75finding_avg_auc', 'pulmo_avg_auc_11task']
        },
        {
            label: '🩺 2026 Clinical Reasoning & Agent Benchmarks (re-verify)',
            note: 'MedConsultBench (consultation agents) · MedThinkVQA (multi-image dx) · EHR-Complex (MIMIC-IV reasoning) · RCQ (real physician queries, Nature Med) · PsychiatryBench (npj) · OGCaReBench (off-guideline RAG) · MedR-Bench (diagnosis/treatment) · ClinicRealm (mortality AUROC) · DALPHIN / PANDA-PLUS (pathology copilot & robustness)',
            benchmarks: ['medconsultbench', 'medthinkvqa', 'ehr_complex', 'rcq_physician_rating', 'psychiatrybench', 'ogcarebench', 'medr_bench_diagnosis', 'medr_bench_treatment', 'clinicrealm_mimic3_mortality', 'clinicrealm_mimic4_mortality', 'dalphin_biobert_sim', 'panda_plus_crossslide_acc']
        },
        {
            label: '🌏 2026 Chinese / Multilingual Clinical Benchmarks',
            note: 'MLB (Ant Group, Chinese scenario) · ClinConsensus (Chinese consensus rubric) · TCM-Eval (Traditional Chinese Medicine) · KorMedMCQA / KorMedMCQA-V (Korean licensing MCQA — ZEO-Med-2 94.0 4-exam avg, Solar Open 2 93.0) · MedAraBench (Arabic)',
            benchmarks: ['mlb_clinical', 'clinconsensus', 'tcm_eval', 'kormedmcqa', 'kormedmcqa_v', 'medarabench_v2', 'medbench_v5']
        },
        {
            label: '🫀 2026 Specialty Imaging / Signal FMs (new models)',
            note: 'CLEAR (auditable CXR, Nature Biomed) · EchoJEPA (echocardiography LVEF MAE) · ZEN (surgical FM) · MIRA (autonomous EHR agent, Nature) · Biosignal M2AE (ECG-PPG wearable) · Astra (3D CT RRG)',
            benchmarks: ['clear_padchest_zeroshot_auroc', 'clear_vindr_zeroshot_auroc', 'echonet_lvef_mae', 'echo_view_classification_acc', 'surgical_fm_frozen_avg', 'mira_mimic4_diagnostic_acc', 'wearable_cvd_5class_auroc', 'wearable_hypertension_auroc', 'ct_rate_forte_rrg', 'ct_rate_radbert_rrg']
        },
        {
            label: '🌍 Regional Medical (Arabic · African)',
            note: 'AfriMed-QA MCQ/SAQ · BiMediX bilingual eval · MedAraBench (24,883 Arabic MCQs)',
            benchmarks: ['afrimed_qa_mcq', 'afrimed_qa_saq', 'bimedix_eval', 'medarabench']
        },
        {
            label: '📈 Clinical Outcome Prediction (ICU)',
            note: 'MIMIC-IV Sepsis 24h-mortality AUROC · MIMIC-AKI XGBoost · eICU cross-generalization · MIMIC-IV 30-day Readmission',
            benchmarks: ['mimic_iv_sepsis_auc', 'mimic_aki_mortality', 'eicu_xgen_auc', 'mimic_iv_readmit']
        },
        {
            label: '🏥 MedHELM Holistic Medical Eval (Stanford)',
            note: 'Stanford CRFM holistic eval — 5 categories × 22 subcategories × 121 tasks (29 clinicians) × 35 benchmarks. Top scores: Claude Opus 4.6 81.5, GPT-5.5 78.4, Med-Gemini 3 Pro 76.2',
            benchmarks: ['medhelm', 'medhelm_clin_dec', 'medhelm_admin', 'medhelm_note_gen', 'medhelm_patient_comm', 'medhelm_research']
        },
        {
            label: '🤖 Medical Agent Benchmarks',
            note: 'AgentClinic (USMLE/NEJM 시뮬레이션) · MedAgentBench (NEJM AI 2025 EHR 환경) · MedAgentsBench (복잡 reasoning) · MultiMedQA · MedArena (Stanford HAI 클리니션 vote) · AgentEHR · MedCalc-Bench Verified (MedGemma 2 카드, S328)',
            benchmarks: ['agentclinic_medqa', 'agentclinic_nejm', 'medagentbench', 'medagentsbench', 'multimedqa', 'medarena_pref', 'medqa_vals_ai', 'agentehr_common_f1', 'agentehr_rare_f1', 'medcalc_bench_verified']
        },
        {
            label: '📋 EHR-grounded & Clinical Notes',
            note: 'EHRNoteQA (MIMIC-IV) · MedRepBench (구조화된 medical 리포트 VLM eval) · ClinicalBench (LLM vs traditional ML on tabular) · EHRQA 텍스트/FHIR · DischargeMe LLM-judge (MedGemma 2 카드, S328)',
            benchmarks: ['ehrnoteqa', 'medrepbench', 'clinicalbench', 'ehrqa', 'ehrqa_fhir', 'dischargeme_course_summary_llm_judge', 'dischargeme_discharge_summary_llm_judge']
        },
        {
            label: '🔬 BMT Pathology / Imaging Benchmarks',
            note: 'PathMCQA · UKBOB · HISTAI · BEETLE · SPIDER · MedMNIST v2 · DermaBench / DermaVQA-DAS · EchoBench · MSD Decathlon · BraTS 2023 · ISIC 2020 · Hyper-Kvasir · OpenI · PadChest-GR · ROCO v2 · RSNA Pneumonia · VinDr-CXR · Ruijin-PD · TCGA-Reports',
            benchmarks: ['pathmcqa', 'ukbob', 'histai_wsi', 'beetle_seg', 'spider_path', 'medmnist_v2', 'dermabench', 'dermavqa_das', 'echobench_med', 'msd_decathlon', 'brats_2023', 'isic_2020', 'hyper_kvasir', 'openi_iu', 'padchest_gr', 'roco_v2', 'rsna_pneumonia', 'vindr_cxr', 'ruijin_pd', 'tcga_reports', 'multimed']
        },
        {
            label: '🧮 Medical Calculation & Long-Context Clinical',
            note: 'MedCalc-Bench (NeurIPS 2024 — 55 medical calc tasks) · LongHealth (long clinical docs QA) · MedRAG (retrieval-augmented medical) · LiveDRBench (deep research)',
            benchmarks: ['medcalc_bench', 'longhealth', 'medrag_bench', 'live_dr_bench']
        },
        {
            label: '🌐 Chinese Medical Benchmarks (BMT)',
            note: 'MedJourney (Chinese clinical workflow 12-task) · CliMedBench (real-world records) · MedDialog (doctor-patient) · MedDialogRubrics (multi-turn diag) · PharmKG (drug-disease KG)',
            benchmarks: ['medjourney_cn', 'climedbench_cn', 'meddialog', 'meddialog_rubrics', 'pharmkg', 'toxicchat_med']
        },
        {
            label: '👩‍⚕️ Nursing AI (NCLEX + 간호학)',
            note: 'NurseLLM 7B (first nursing-specialized LLM, Imperial+Manchester 2025) · NCLEX-RN (US 간호사 면허) + Chinese-translated · Chinese National Nursing Licensure (Qwen-2.5 88.9 SOTA) · Nursing MCQ 618 · Nursing Education LLM Eval',
            benchmarks: ['nclex_rn', 'nclex_cn_translated', 'cn_nursing_licensing', 'nurse_mcq_618', 'nurse_education_eval']
        },
        {
            label: '⌚ Time-Series & Wearable Health',
            note: 'TimesFM 1/2.5 zero-shot forecasting · GIFT-Eval · PH-LLM Sleep/Fitness MCQ (PH-LLM beats human experts: sleep 79 vs 76, fitness 88 vs 71) · LSM-2 health classify/BMI/imputation · Apple 57-task · Wearable CVD/BP/Mental',
            benchmarks: ['timesfm_eval', 'gift_eval_ts', 'ph_llm_sleep', 'ph_llm_fitness', 'lsm2_health_classify', 'lsm2_bmi_regression', 'lsm2_imputation', 'apple_wearable_57', 'wearable_cvd_hiv', 'wearable_jepa_bp', 'wearable_movement_mental']
        },
        {
            label: '🏛️ MLCommons MedPerf (Federated)',
            note: 'MedPerf federated 의료 AI 평가 플랫폼 · FeTS 2.0 BraTS (post-op GBM Dice 0.95) · FeTS 2024 aggregation · MLPerf Inference 3D U-Net (KiTS19) · AILuminate medical safety · GaNDLF FDA-aligned',
            benchmarks: ['mlcommons_medperf', 'fets_2_brats', 'fets_2024_aggregation', 'ailuminate_med', 'mlperf_inference_med', 'medperf_pancreas', 'medperf_cloud_mask', 'medperf_surgical']
        },
        {
            label: '🧊 3D Medical Segmentation (SAM 3 / VISTA3D / MedSAM 3)',
            note: 'SAM 3 (Meta Nov 2025) PCS · MedSAM 3 (text-promptable medical) · VISTA3D (NVIDIA MONAI 127-organ) · SAM-Med3D Turbo · SegVol · SAT-Pro · nnInteractive · LiTS · PROMISE12 · ISLES 2024 · Med80 cross-dataset',
            benchmarks: ['sa_co', 'sam3_pcs_image', 'sam3_pcs_video', 'medsam3_2d_avg', 'lits_3d', 'promise12', 'isles_2024', 'med80_avg', 'vista3d_organs', 'ct_3d_seg_avg']
        },
        {
            label: '🩻 Advanced Medical Imaging (CXR/Path/Derm/Retina)',
            note: 'CheXpert Plus (largest paired CXR-text) · CXPMRG-Bench (CVPR 2025) · MCA-RG (MICCAI 2025) · CXR-LT 2024 (long-tailed) · MS-CXR · Chest ImaGenome · Structured Radiology Report Eval (EMNLP 2025) · SIIM-ACR Pneumothorax · HAM10000 · DRIVE retinal · DDSM mammography · RSNA Brain Hemorrhage · STOIC COVID CT',
            benchmarks: ['chexpert_plus', 'cxpmrg_bench', 'mca_rg_miccai25', 'cxr_lt_2024', 'ms_cxr', 'chest_imagenome', 'structured_radiology_2025', 'siim_acr_pneumothorax', 'ham10000', 'drive_retinal', 'ddsm_mammo', 'rsna_brain_hemorrhage', 'stoic_2021']
        },
        {
            label: '🧪 BMT Bio Protocols & Long-form Bio Tasks',
            note: 'BioProBench (생물학 프로토콜 reasoning) · Long-form Virology Tasks (agentic biorisk uplift)',
            benchmarks: ['bioprobench', 'long_form_virology']
        },
        {
            label: '🌏 National Medical Licensing & Sovereign Eval',
            note: 'IgakuQA (Japan SOTA) · NEET-PG (India) · CMExam (China) · PromedQA (Chinese Tsinghua) · M42 Clinical · Synapxe SG · NHS AIDE · UHN Clin · Delphi 1,000-Disease (DKFZ+EMBL Nature 2025) · BioMistral Multilingual',
            benchmarks: ['igakuqa', 'jmedbench', 'jmed_lora_eval', 'neet_pg', 'indic_med_bench', 'cmexam_cn', 'promedqa_cn', 'm42_clinical_avg', 'synapxe_sg_eval', 'nhs_aide_eval', 'uhn_clin_bench', 'delphi_disease_risk', 'biomistral_multilingual', 'owkin_path_avg', 'openai_healthbench_hard']
        }
    ],

    VENDOR_GROUPS: {
        'OpenAI':                            '#10b981',
        'Google DeepMind':                   '#4285f4',
        'Google':                            '#4285f4',
        'Anthropic':                         '#d97706',
        'Saama (Aaditya Ura)':               '#a855f7',
        'Avignon Univ + Nantes Univ':        '#06b6d4',
        'EPFL + Yale':                       '#f59e0b',
        'Microsoft Research':                '#3b82f6',
        'Microsoft + Google':                '#3b82f6',
        'Microsoft + Providence':            '#3b82f6',
        'Stanford + Toronto':                '#dc2626',
        'Stanford AIMI':                     '#dc2626',
        'UCL + LMU Munich':                  '#84cc16',
        'Meta AI':                           '#1877f2',
        'Bowang Lab (UoT)':                  '#f97316',
        'OpenMEDLab (Shanghai AI Lab)':      '#ef4444',
        'Shanghai AI Lab':                   '#ef4444',
        'Moorfields + UCL':                  '#84cc16',
        'Paige AI + MSK':                    '#ec4899',
        'Mahmood Lab (Harvard)':             '#a855f7',
        'Hippocratic AI':                    '#22d3ee',
        'OpenMeditron (EPFL+Yale)':          '#f59e0b',
        'MAGIC-AI4Med (Shanghai Jiao Tong)': '#ef4444',
        'M42 Health (UAE)':                  '#10b981',
        'HPAI BSC (Barcelona)':              '#fb923c',
        'FreedomIntelligence (CUHK)':        '#dc2626',
        'Stanford CRFM':                     '#dc2626',
        'Yale + UPenn':                      '#84cc16',
        'Cedars-Sinai (echonet)':            '#ec4899',
        'Cedars-Sinai':                      '#ec4899',
        'Google Health':                     '#4285f4',
        'Monash University':                 '#fb923c',
        'Univ Florida + NVIDIA':             '#76b900',
        'Microsoft Research':                '#3b82f6',
        'Together AI':                       '#a855f7',
        'AI Singapore':                      '#0ea5e9',
        'Tsinghua / SJTU':                   '#ef4444',
        'Zhengzhou University':              '#ef4444',
        'OpenI / Shandong Univ':             '#ef4444',
        'SCUTCyR (S. China Univ. of Tech.)': '#ef4444',
        'NCBI / NIH':                        '#3b82f6',
        'Korea Univ + NCBI':                 '#84cc16',
        'Stanford AIMI':                     '#dc2626',
        'Emily Alsentzer (MIT/Harvard)':     '#a855f7',
        'Stanford (Hiesinger Lab)':          '#dc2626',
        'UT Southwestern':                   '#dc2626',
        'Shanghai Jiao Tong (Wu et al)':     '#ef4444',
        'Stanford / Daejin Univ':            '#dc2626',
        'SNUH + Naver Cloud':                '#03c75a',
        'Seoul National University Hospital':'#03c75a',
        'Lunit + KAIST + SNU + Kakao Healthcare': '#0090d4',
        'Lunit':                             '#0090d4',
        'VUNO':                              '#22c55e',
        'Kakao Healthcare':                  '#fee500',
        'KAIST':                             '#004080',
        'Stanford + Hospital Italiano':      '#dc2626',
        'SmartLab HKUST + InternVL Team':    '#ef4444',
        'Lehigh + IBM':                      '#3b82f6',
        'OpenBMB':                           '#a855f7',
        'Google DeepMind + Isomorphic Labs': '#4285f4',
        'Meta FAIR':                         '#1877f2',
        'EvolutionaryScale (ex-Meta)':       '#0866ff',
        'IPD UW (Baker Lab)':                '#7c3aed',
        'Boltz-AI (MIT)':                    '#a855f7',
        'Chai Discovery':                    '#10b981',
        'OpenFold Consortium':               '#06b6d4',
        'IBM Research':                      '#054ada',
        'UC San Diego (Wang Lab)':           '#dc2626',
        'Microsoft Research Asia':           '#3b82f6',
        'Google Research':                   '#4285f4',
        'NVIDIA':                            '#76b900',
        'Isomorphic Labs':                   '#7c3aed',
        'Tencent AI Lab':                    '#0ea5e9',
        'Recursion + Valence Labs':          '#f97316',
        'Absci':                             '#dc2626',
        'Harvard MGB':                       '#a855f7',
        'MBZUAI Oryx':                       '#10b981',
        'MBZUAI':                            '#10b981',
        'Google Research + UCT':             '#fbbf24',
        'Yale + Google':                     '#84cc16',
        'MIT Media Lab':                     '#ec4899',
        'UCSD':                              '#dc2626',
        'MedHalt Consortium':                '#a855f7',
        'MIT LCP':                           '#3b82f6',
        'MIT LCP + BIDMC':                   '#3b82f6',
        'PUMC + Beihang':                    '#ef4444',
        'Duke + UCB':                        '#0ea5e9',
        'ELYZA (Japan)':                     '#bc002d',
        'CyberAgent + Univ Tokyo':           '#ff6b00',
        'Univ Tokyo Hospital':               '#bc002d',
        'Stockmark (Japan)':                 '#0070bb',
        'Preferred Networks (Japan)':        '#1d3557',
        'Rikkyo Univ':                       '#5e2750',
        'DKFZ + EMBL':                       '#000000',
        'Aignostics + Mayo Clinic':          '#0033a0',
        'Aignostics + Charité Berlin':       '#dc143c',
        'TUM München (Germany)':             '#0033a0',
        'Siemens Healthineers':              '#009999',
        'Avignon Univ + Nantes Univ + CNRS': '#002654',
        'Owkin (France)':                    '#7c3aed',
        'Raidium (France)':                  '#ed2939',
        'NHS England + Aide':                '#005eb8',
        'Moorfields + UCL + DeepMind':       '#005eb8',
        'UCL AI Centre':                     '#500778',
        'Google DeepMind UK':                '#4285f4',
        'Imperial College London':           '#003e74',
        'UHN AI Hub + Vector Institute':     '#ff0000',
        'Vector Institute (Canada)':         '#ff0000',
        'McGill + Mila (Canada)':            '#ed1b24',
        'T-CAIREM Univ Toronto':             '#002a5c',
        'Fractal Analytics (India)':         '#ff9933',
        'FreedomIntelligence (CUHK + India consortium)': '#ff9933',
        'AI4Bharat (IIT Madras)':            '#ff9933',
        'AZmed (India + France)':            '#ff9933',
        'M42 + Cerebras + Core42 (UAE)':     '#00732f',
        'M42 + Cerebras (UAE)':              '#00732f',
        'TII UAE':                           '#00732f',
        'Synapxe (Singapore MOH)':           '#ed2939',
        'Alibaba DAMO Academy':              '#ff6a00',
        'Tencent AI Lab (Yuanbao)':          '#0ea5e9',
        'Baidu Research':                    '#2932e1',
        'Tsinghua THUDM':                    '#660874',
        'iFLYTEK':                           '#005baa',
        'MIT CSAIL':                         '#a31f34',
        'OpenAI Research':                   '#10b981',
        'Anthropic Health Research':         '#d97706',
        'NIH NCBI':                          '#3b82f6'
    },

    _models: [],
    _benchmarks: [],
    _scores: [],
    _sortStates: {},

    _cycleSort: function(tableId, key, defaultDir) {
        var s = this._sortStates[tableId] || { key: null, dir: null };
        if (s.key !== key) {
            this._sortStates[tableId] = { key: key, dir: defaultDir || 'desc' };
        } else if (s.dir === 'desc') {
            this._sortStates[tableId] = { key: key, dir: 'asc' };
        } else if (s.dir === 'asc') {
            this._sortStates[tableId] = { key: null, dir: null };
        } else {
            this._sortStates[tableId] = { key: key, dir: defaultDir || 'desc' };
        }
    },
    _sortIndicator: function(tableId, key) {
        var s = this._sortStates[tableId];
        if (!s || s.key !== key) return '';
        return s.dir === 'asc' ? ' ▲' : s.dir === 'desc' ? ' ▼' : '';
    },
    _makeSortableTh: function(tableId, key, label, defaultDir, onClick) {
        var th = document.createElement('th');
        th.textContent = label + this._sortIndicator(tableId, key);
        th.style.cursor = 'pointer';
        th.setAttribute('role', 'button');
        th.setAttribute('title', '클릭하여 정렬 (' + (defaultDir === 'asc' ? 'asc → desc → off' : 'desc → asc → off') + ')');
        var s = this._sortStates[tableId];
        if (s && s.key === key) {
            th.style.color = '#3b82f6';
            th.style.fontWeight = 'bold';
        }
        th.addEventListener('click', onClick);
        return th;
    },

    init: function(models, benchmarks, scores) {
        this._models = models || [];
        this._benchmarks = benchmarks || [];
        this._scores = scores || [];
    },

    render: function() {
        this._models = App.data.models;
        this._benchmarks = App.data.benchmarks;
        this._scores = App.data.scores;
        var self = this;
        // Sections render as separate tasks, in the same order, so the tab paints
        // after the first one instead of blocking until every chart is built.
        App.renderChunked('med-render', [
            function() { self._renderCategoryMap(); },
            function() { self._renderBenchmarkTable(); },
            function() { self._renderTimeline(); },
            function() { self._renderTimelineInfographic(); },
            function() { self._renderRadar(); },
            function() { if (typeof MedicalAICharts !== 'undefined' && MedicalAICharts.renderAll) MedicalAICharts.renderAll(); }
        ], function(fn) { fn(); }, { first: 1, budget: 8 });
        var periodSel = document.getElementById('med-timeline-period');
        var yModeSel = document.getElementById('med-timeline-y-mode');
        if (periodSel && !periodSel._wired) {
            periodSel._wired = true;
            periodSel.addEventListener('change', function() { self._renderTimeline(); });
        }
        if (yModeSel && !yModeSel._wired) {
            yModeSel._wired = true;
            yModeSel.addEventListener('change', function() { self._renderTimeline(); });
        }
        // Wire download buttons for timeline infographic
        ['png', 'svg', 'csv'].forEach(function(fmt) {
            var btn = document.getElementById('med-ti-' + fmt);
            if (btn && !btn._wired) {
                btn._wired = true;
                btn.addEventListener('click', function() { self._downloadTimelineInfographic(fmt); });
            }
        });
        // Wire window selector
        var tiMonths = document.getElementById('med-ti-months');
        if (tiMonths && !tiMonths._wired) {
            tiMonths._wired = true;
            tiMonths.addEventListener('change', function() {
                self._renderTimelineInfographic();
            });
        }
    },

    _getModel: function(mid) {
        return ((typeof App !== 'undefined' && App.idMap) ? App.idMap(this._models)[mid] : this._models.find(function(m) { return m.id === mid; }));
    },
    _getBenchmark: function(bid) {
        return ((typeof App !== 'undefined' && App.idMap) ? App.idMap(this._benchmarks)[bid] : this._benchmarks.find(function(b) { return b.id === bid; }));
    },
    _getScore: function(mid, bid) {
        // O(1) shared-index lookup instead of an O(N) scan of ~18K scores.
        var idx = (typeof App !== 'undefined' && App.getScoreIndex) ? App.getScoreIndex() : null;
        if (idx && idx.byModelBench) {
            var hit = idx.byModelBench[mid + '|' + bid];
            return hit ? hit.value : null;
        }
        var s = this._scores.find(function(x) { return x.model_id === mid && x.benchmark_id === bid; });
        return s ? s.value : null;
    },
    _categoryOf: function(mid) {
        return this.CATEGORIES.find(function(c) { return c.models.indexOf(mid) !== -1; });
    },

    _renderCategoryMap: function() {
        var el = document.getElementById('med-category-map');
        if (!el) return;
        el.textContent = '';
        var self = this;

        var grid = document.createElement('div');
        grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-4';

        this.CATEGORIES.forEach(function(cat) {
            var card = document.createElement('div');
            card.className = 'bg-gray-900 border border-gray-800 rounded-lg p-4';
            card.addEventListener('click', (function(catCode) {
                return function(e) {
                    if (e.shiftKey && typeof MedicalAICharts !== 'undefined' && MedicalAICharts.openCategoryLeaderboard) {
                        MedicalAICharts.openCategoryLeaderboard(catCode);
                    }
                };
            })(cat.code));
            card.title = (card.title || '') + ' · Shift+click for leaderboard';

            var head = document.createElement('div');
            head.className = 'flex items-center justify-between mb-2';
            var title = document.createElement('h3');
            title.className = 'text-base font-semibold text-gray-200';
            title.textContent = cat.icon + ' ' + cat.label;
            head.appendChild(title);
            var count = document.createElement('span');
            count.className = 'text-xs text-gray-500';
            var present = cat.models.filter(function(mid) { return self._getModel(mid); });
            count.textContent = present.length + ' models';
            head.appendChild(count);
            card.appendChild(head);

            var note = document.createElement('p');
            note.className = 'text-xs text-gray-500 mb-3';
            note.textContent = cat.note;
            card.appendChild(note);

            var list = document.createElement('div');
            list.className = 'space-y-1';
            present.forEach(function(mid) {
                var m = self._getModel(mid);
                if (!m) return;
                var row = document.createElement('div');
                row.className = 'flex justify-between text-xs';
                var nm = document.createElement('span');
                var rd = m.release_date || m.released_at;
                if (rd && rd.length >= 7) rd = rd.slice(0, 7);
                nm.textContent = m.name + (rd ? ' (' + rd + ')' : '');
                nm.style.cursor = 'pointer';
                nm.title = mid + ' — 클릭하면 모델 상세';
                nm.addEventListener('click', (function(modelId) {
                    return function() {
                        if (typeof Modal !== 'undefined' && Modal.showModel) Modal.showModel(modelId);
                    };
                })(mid));
                row.appendChild(nm);
                var vd = document.createElement('span');
                vd.className = 'text-gray-500';
                vd.textContent = m.vendor || '—';
                row.appendChild(vd);
                list.appendChild(row);
            });
            card.appendChild(list);
            grid.appendChild(card);
        });
        el.appendChild(grid);
    },

    _renderBenchmarkTable: function() {
        var el = document.getElementById('med-benchmark-table');
        if (!el) return;
        el.textContent = '';
        var self = this;

        var allModelIds = [];
        this.CATEGORIES.forEach(function(cat) {
            cat.models.forEach(function(mid) {
                if (allModelIds.indexOf(mid) === -1 && self._getModel(mid)) allModelIds.push(mid);
            });
        });
        var allBenchIds = this.BENCHMARK_SUITES.reduce(function(acc, s) { return acc.concat(s.benchmarks); }, []);
        var idxMed = (typeof App !== 'undefined' && App.getScoreIndex) ? App.getScoreIndex() : null;
        if (idxMed && idxMed.byBench) {
            allBenchIds.forEach(function(bid) {
                var rows = idxMed.byBench[bid];
                if (!rows) return;
                for (var i = 0; i < rows.length; i++) {
                    var mid = rows[i].model_id;
                    if (allModelIds.indexOf(mid) === -1 && self._getModel(mid)) allModelIds.push(mid);
                }
            });
        } else {
            this._scores.forEach(function(s) {
                if (allBenchIds.indexOf(s.benchmark_id) !== -1 && allModelIds.indexOf(s.model_id) === -1) {
                    if (self._getModel(s.model_id)) allModelIds.push(s.model_id);
                }
            });
        }

        var totalScores = 0, benchHits = {};
        if (idxMed && idxMed.byBench) {
            allBenchIds.forEach(function(bid) {
                var rows = idxMed.byBench[bid];
                if (!rows) return;
                totalScores += rows.length;
                benchHits[bid] = rows.length;
            });
        } else {
            this._scores.forEach(function(s) {
                if (allBenchIds.indexOf(s.benchmark_id) !== -1) {
                    totalScores++;
                    benchHits[s.benchmark_id] = (benchHits[s.benchmark_id] || 0) + 1;
                }
            });
        }
        var summary = document.createElement('p');
        summary.className = 'text-xs text-gray-500 mb-3';
        var sb = document.createElement('strong');
        sb.className = 'text-gray-300';
        sb.textContent = totalScores + ' verified Medical AI scores';
        summary.appendChild(sb);
        summary.appendChild(document.createTextNode(' across '));
        var sc = document.createElement('strong');
        sc.className = 'text-gray-300';
        sc.textContent = String(Object.keys(benchHits).length);
        summary.appendChild(sc);
        summary.appendChild(document.createTextNode(' active benchmarks · click any score cell for source/history modal · click model name for details'));
        el.appendChild(summary);

        this.BENCHMARK_SUITES.forEach(function(suite, suiteIdx) {
            var activeBids = suite.benchmarks.filter(function(bid) {
                return allModelIds.some(function(mid) { return self._getScore(mid, bid) != null; });
            });
            if (activeBids.length === 0) return;

            var rowIds = allModelIds.filter(function(mid) {
                return activeBids.some(function(bid) { return self._getScore(mid, bid) != null; });
            });
            if (rowIds.length === 0) return;

            var TABLE_ID = 'med-suite-' + suiteIdx;

            var sortS = self._sortStates[TABLE_ID];
            if (sortS && sortS.key && sortS.dir) {
                rowIds.sort(function(a, b) {
                    var va, vb;
                    if (sortS.key === 'model') {
                        var ma = self._getModel(a), mb = self._getModel(b);
                        va = ma ? ma.name : a;
                        vb = mb ? mb.name : b;
                    } else if (sortS.key === 'category') {
                        var ca = self._categoryOf(a), cb = self._categoryOf(b);
                        va = ca ? ca.label : '';
                        vb = cb ? cb.label : '';
                    } else if (sortS.key === 'vendor') {
                        var ma2 = self._getModel(a), mb2 = self._getModel(b);
                        va = ma2 && ma2.vendor ? ma2.vendor : '';
                        vb = mb2 && mb2.vendor ? mb2.vendor : '';
                    } else {
                        va = self._getScore(a, sortS.key);
                        vb = self._getScore(b, sortS.key);
                    }
                    var aNull = va == null || va === '', bNull = vb == null || vb === '';
                    if (aNull && bNull) return 0;
                    if (aNull) return 1;
                    if (bNull) return -1;
                    if (typeof va === 'string') {
                        return sortS.dir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
                    }
                    return sortS.dir === 'asc' ? va - vb : vb - va;
                });
            } else {
                rowIds.sort(function(a, b) {
                    var ca = self._categoryOf(a), cb = self._categoryOf(b);
                    var ia = ca ? self.CATEGORIES.indexOf(ca) : 99;
                    var ib = cb ? self.CATEGORIES.indexOf(cb) : 99;
                    if (ia !== ib) return ia - ib;
                    var sa = activeBids.reduce(function(acc, bid) { var v = self._getScore(a, bid); return acc + (v != null ? v : 0); }, 0);
                    var sb2 = activeBids.reduce(function(acc, bid) { var v = self._getScore(b, bid); return acc + (v != null ? v : 0); }, 0);
                    return sb2 - sa;
                });
            }

            var maxes = {};
            activeBids.forEach(function(bid) {
                var max = 0;
                rowIds.forEach(function(mid) {
                    var v = self._getScore(mid, bid);
                    if (v != null && v > max) max = v;
                });
                maxes[bid] = max;
            });

            var suiteHead = document.createElement('div');
            suiteHead.className = 'mt-6 mb-2';
            var suiteTitle = document.createElement('h4');
            suiteTitle.className = 'text-sm font-semibold text-gray-200';
            suiteTitle.textContent = suite.label + '  (' + activeBids.length + ' benchmarks · ' + rowIds.length + ' models)';
            suiteHead.appendChild(suiteTitle);
            var suiteNote = document.createElement('p');
            suiteNote.className = 'text-xs text-gray-500';
            suiteNote.textContent = suite.note;
            suiteHead.appendChild(suiteNote);
            el.appendChild(suiteHead);

            var wrap = document.createElement('div');
            wrap.className = 'overflow-x-auto';
            var table = document.createElement('table');
            table.className = 'sota-table text-sm';

            var thead = document.createElement('thead');
            var hr = document.createElement('tr');
            hr.appendChild(self._makeSortableTh(TABLE_ID, 'model', 'Model', 'asc', function() {
                self._cycleSort(TABLE_ID, 'model', 'asc');
                self._renderBenchmarkTable();
            }));
            var thC = self._makeSortableTh(TABLE_ID, 'category', 'Category', 'asc', function() {
                self._cycleSort(TABLE_ID, 'category', 'asc');
                self._renderBenchmarkTable();
            });
            thC.style.fontSize = '11px';
            hr.appendChild(thC);
            var thV = self._makeSortableTh(TABLE_ID, 'vendor', 'Vendor', 'asc', function() {
                self._cycleSort(TABLE_ID, 'vendor', 'asc');
                self._renderBenchmarkTable();
            });
            thV.style.fontSize = '11px';
            hr.appendChild(thV);
            activeBids.forEach(function(bid) {
                var b = self._getBenchmark(bid);
                var label = b ? b.name : bid;
                var th = self._makeSortableTh(TABLE_ID, bid, label, 'desc', (function(localBid) {
                    return function() {
                        self._cycleSort(TABLE_ID, localBid, 'desc');
                        self._renderBenchmarkTable();
                    };
                })(bid));
                th.style.fontSize = '10px';
                th.style.whiteSpace = 'nowrap';
                hr.appendChild(th);
            });
            thead.appendChild(hr);
            table.appendChild(thead);

            var tbody = document.createElement('tbody');
            rowIds.forEach(function(mid) {
                var m = self._getModel(mid);
                var cat = self._categoryOf(mid);
                var tr = document.createElement('tr');

                var tdName = document.createElement('td');
                tdName.textContent = m ? m.name : mid;
                tdName.style.whiteSpace = 'nowrap';
                tdName.style.cursor = 'pointer';
                tdName.title = mid + ' — 클릭하면 모델 상세';
                tdName.addEventListener('click', (function(modelId) {
                    return function() {
                        if (typeof Modal !== 'undefined' && Modal.showModel) Modal.showModel(modelId);
                    };
                })(mid));
                tr.appendChild(tdName);

                var tdCat = document.createElement('td');
                tdCat.textContent = cat ? (cat.icon + ' ' + cat.label.split(' ')[0]) : '—';
                tdCat.style.fontSize = '11px';
                tdCat.style.color = Theme.textMuted;
                tdCat.style.whiteSpace = 'nowrap';
                tr.appendChild(tdCat);

                var tdV = document.createElement('td');
                tdV.textContent = m ? (m.vendor || '—') : '—';
                tdV.style.fontSize = '11px';
                tdV.style.color = Theme.textMuted;
                tdV.style.whiteSpace = 'nowrap';
                tr.appendChild(tdV);

                activeBids.forEach(function(bid) {
                    var td = document.createElement('td');
                    td.style.textAlign = 'center';
                    var v = self._getScore(mid, bid);
                    if (v != null) {
                        var bench = self._getBenchmark(bid);
                        var unit = bench && bench.metric ? bench.metric : '';
                        td.textContent = v.toFixed(unit === 'fps' || unit === 'seconds' || unit === 'hours' || unit === 'elo' ? 0 : 1);
                        var ratio = maxes[bid] > 0 ? v / maxes[bid] : 0;
                        if (ratio >= 0.99) { td.style.color = Theme.series[0]; td.style.fontWeight = 'bold'; }
                        else if (ratio >= 0.85) td.style.color = Theme.series[1];
                        else if (ratio >= 0.7) td.style.color = Theme.series[2];
                        else td.style.color = Theme.series[3];
                        td.style.cursor = 'pointer';
                        td.setAttribute('role', 'button');
                        td.title = '클릭하면 검증 소스';
                        td.addEventListener('click', (function(m, b) {
                            return function() {
                                if (typeof Modal !== 'undefined' && Modal.showScoreSource) Modal.showScoreSource(m, b);
                            };
                        })(mid, bid));
                    } else {
                        td.textContent = '—';
                        td.style.color = Theme.textDisabled;
                    }
                    tr.appendChild(td);
                });
                tbody.appendChild(tr);
            });
            table.appendChild(tbody);
            wrap.appendChild(table);
            el.appendChild(wrap);
        });
    },

    // Curated parameter sizes (B) for medical models — used when name doesn't carry "NB" suffix.
    KNOWN_PARAMS_MED: {
        'openai/chatgpt-clinicians-gpt54': null,
        'google/med-gemini-3-pro': null,
        'google/med-gemini-l-2': null,
        'google/med-gemini-l-1': null,
        'google/med-palm-2': 340,
        'google/med-palm-1': 540,
        'google/medgemma-27b': 27,
        'google/medgemma-9b': 9,
        'google/medgemma-1.5-4b': 4,
        'google/medgemma-2-e4b-it': 4.5,
        'google/medgemma-2-26b-a4b-it': 25.2,
        'saama/openbiollm-llama3-70b': 70,
        'saama/openbiollm-llama3-8b': 8,
        'biomistral/biomistral-7b': 7,
        'mistral/biomistral-2-7b': 7,
        'epfl/meditron-70b': 70, 'epfl/meditron-7b': 7,
        'openmeditron/meditron3-70b': 70, 'openmeditron/meditron3-8b': 8,
        'microsoft/biogpt-large': 1.5,
        'stanford/clinical-camel': 70,
        'ucl/medalpaca-13b': 13,
        'magic-ai4med/mmedlm-2-70b': 70, 'magic-ai4med/mmedlm-2-7b': 7, 'magic-ai4med/mmedlm-2-1.8b': 1.8,
        'm42-health/med42-v2-70b': 70, 'm42-health/med42-v2-8b': 8,
        'm42-uae/med42-2-70b': 70, 'm42-uae/med42-1-70b': 70,
        'tii-uae/falcon-bio-medical': 40,
        'hpai-bsc/aloe-beta-70b': 70, 'hpai-bsc/aloe-beta-8b': 8,
        'freedomintelligence/apollo-medlm-7b': 7,
        'freedomintelligence/apollo-7b': 7, 'freedomintelligence/apollo-6b': 6, 'freedomintelligence/apollo-2b': 2,
        'freedomintelligence/huatuogpt-ii-7b': 7, 'freedomintelligence/huatuogpt-o1-72b': 72,
        'freedomintelligence/huatuogpt-vision-7b': 7, 'freedomintelligence/huatuogpt-vision-34b': 34,
        'stanford/biomedlm-2.7b': 2.7,
        'chaoyi-wu/pmc-llama-13b': 13,
        'yale/me-llama-13b': 13,
        'tencent/medchat-llm-13b': 13,
        'scutcyr/bianque-2': 6,
        'thu-coai/zhongjing-13b': 13,
        'thudm/doctorglm-6b': 6, 'thudm/glm-medical-9b': 9,
        'openi-cn/biancang-7b': 7,
        'ziya/asclepius-llama2-13b': 13,
        'stanford/almanac-rag': null,
        'together-ai/dragonfly-med-8b': 8,
        'shanghai-ai-lab/intern-medical-25b': 25,
        'shanghai-ai-lab/puyu-medical-7b': 7,
        'shanghai-ai-lab/radfm': 14,
        'openbmb/uni-med-vlm-8b': 8,
        'microsoft/biomedclip': 0.4, 'microsoft/llava-med': 7,
        'microsoft/rad-dino': 0.3, 'microsoft/cxr-foundation': 0.3,
        'microsoft/medimageinsight': null, 'microsoft/healthgpt': null,
        'microsoft/pubmedbert': 0.11, 'microsoft/prov-gigapath': 1.1,
        'meta/sam-2.1-large': 0.22, 'meta/sam-1-vit-h': 0.64,
        'bowang-lab/medsam-2': 0.4, 'bowang-lab/medsam': 0.09,
        'openmedlab/sam-med2d': 0.27, 'openmedlab/sam-med3d': 0.4,
        'shanghai-ai-lab/visionfm': 1.0,
        'stanford/chexzero': 0.15, 'moorfields/retfound': 0.3,
        'paige-ai/virchow2': 0.6, 'paige-ai/virchow2g': 1.85,
        'mahmoodlab/uni2': 0.6, 'mahmoodlab/conch': 0.4, 'mahmoodlab/titan': 1.0, 'mahmoodlab/pathchat': null,
        'ufl-nvidia/gatortron-large': 8.9,
        'stanford-emily/clinicalbert': 0.11, 'ncbi-nlm/bluebert-large': 0.34,
        'ncbi-nlm/biobert-large': 0.34, 'stanford/clinical-modernbert': 0.4,
        'google-deepmind/alphafold-3': null, 'google-deepmind/alphafold-2': null,
        'meta/esmfold-3b': 3, 'meta/esm3-98b': 98,
        'ipd/rosettafold-3': null,
        'boltz-ai/boltz-2': null, 'boltz-ai/boltz-1': null,
        'chai-discovery/chai-1': null, 'deepmind/alphafold-server': null,
        'openfold/openfold-3': null,
        'absci/absci-design-fm': null, 'isomorphic/iso-rx-v1': null,
        'ibm/molformer-1.1b': 1.1, 'ibm/gp-molformer-1.1b': 1.1,
        'ucsd/chemfm-3b': 3,
        'msr-asia/tamgen-3b': 3, 'google/tx-llm': null, 'nvidia/bionemo-2': null,
        'lamgen/lamgen-3d': null, 'valence-labs/recursion-phenomml': null,
        'snuh-naver/kmed-ai': null, 'snuh/snu-med-llm-v1': null,
        'lunit/medscale-foundation-32b': 32,
        'lunit/insight-cxr-v4': null, 'lunit/insight-mmg-v3': null,
        'vuno/med-deepcars': null, 'vuno/med-chest-x-detect': null,
        'kakao-healthcare/kakaohealth-foundation-7b': 7,
        'kaist/medkaist-llm-13b': 13,
        'stanford/med-flamingo-9b': 9,
        'smartlab/meddr-internvl-40b': 40,
        'taokz/biomedgpt-large': 0.182, 'taokz/biomedgpt-xlarge': 0.472,
        'echonet/echoclip': 0.4, 'echonet/echofm': null, 'echonet/echo-vision-fm': null,
        'google/derm-foundation': 0.4, 'monash/panderm': 0.6,
        'harvard/medversa-8b': 8,
        'rad-onc/maira-2': 7, 'rad-onc/maira-1': 7,
        'rad-onc/cheXagent-8b': 8, 'rad-onc/cxr-pro': 0.3,
        'rad-onc/llm-cxr': 7, 'rad-onc/rgrg': 0.2,
        'mit/mimic-cxr-baseline': 0.05, 'stanford/chexpert-baseline': 0.05,
        'phys-intelligence/medic-aki-xgb': 0.001, 'duke/clin-mortality-llm': 7,
        'mbzuai-oryx/bimedix-2': 56, 'mbzuai-oryx/bimedix': 56,
        'mbzuai/medarabench-baseline': 7,
        'google/afrimed-qa-baseline': null,
        'yale/medic-eval-baseline': 7,
        'mit-mediallab/medhallu-detector': 7, 'ucsd/medhallbench-judge': 7,
        'stanford/medhalt-eval': null, 'stanford/clinical-pred-bert': 0.11,
        'mit-mimic/mimic-iv-bench': null,
        'hippocratic-ai/polaris-3': 4200, 'hippocratic-ai/polaris-2': null, 'hippocratic-ai/polaris-1': 1000,
        'elyza/elyza-llm-med-7b': 7, 'elyza/elyza-llm-med-70b': 70,
        'cyberagent/medcalm-7b': 7, 'univ-tokyo/jmedlora-7b': 7,
        'stockmark/stockmark-medical-13b': 13,
        'preferred-networks/pfn-bio-medic-13b': 13,
        'rikkyo/jmedllm-bilingual-13b': 13,
        'dkfz-embl/disease-risk-fm': null,
        'aignostics-mayo/path-fm': null, 'charite/aignostics-rudolf': null,
        'tum/medbert-de-large': 0.34, 'siemens-healthineers/aifm': null,
        'owkin/h-optimus-1': 1.1, 'owkin/dragon-2-fm': null,
        'raidium/medfound-3': null,
        'nhs-england/aide-clinical-llm': null,
        'moorfields-deepmind/retfound-2': 0.3,
        'ucl-aisl/aisl-clinical-13b': 13,
        'deepmind/dolphin-clinical': null, 'imperial/imperial-medical-llm': 13,
        'vector/uhn-foundation-7b': 7, 'vector/clairvoyance-13b': 13,
        'mcgill-mila/cliniclm-7b': 7, 'tcairem/healthbench-7b': 7,
        'fractal/vaidya-2': 30, 'fractal/vaidya-1': null,
        'ai4bharat/airavata-medical': 7, 'azmed/eve-radiology': null,
        'ihis-singapore/clinical-clm-7b': 7, 'ai-singapore/sea-medlex-13b': 13,
        'ai-singapore-mlb/aimedlex': null,
        'alibaba-damo/sumihealth-72b': 72,
        'tencent/medllm-2': null, 'baidu/wenxin-yiyi-medical': null,
        'iflytek/spark-medical-3': null,
        'mit/clipath-3': 0.6, 'openai/openai-health-research': null,
        'anthropic/claude-medical-eval': null, 'nih/c-medbert-2': 0.34,
        'stanford/clinicalformer-3': 0.4
    },

    // Map model_id → country/region label for the timeline grouping.
    // Matches the country categories defined in CATEGORIES (global-japan, etc).
    _COUNTRY_BY_CATEGORY_CODE: {
        'korean-medical': { code: 'kr', label: 'Korea', flag: '🇰🇷' },
        'global-japan':    { code: 'jp', label: 'Japan', flag: '🇯🇵' },
        'global-germany':  { code: 'de', label: 'Germany', flag: '🇩🇪' },
        'global-france':   { code: 'fr', label: 'France', flag: '🇫🇷' },
        'global-uk':       { code: 'uk', label: 'UK', flag: '🇬🇧' },
        'global-canada':   { code: 'ca', label: 'Canada', flag: '🇨🇦' },
        'global-india':    { code: 'in', label: 'India', flag: '🇮🇳' },
        'global-uae':      { code: 'ae', label: 'UAE', flag: '🇦🇪' },
        'global-singapore':{ code: 'sg', label: 'Singapore', flag: '🇸🇬' },
        'global-china':    { code: 'cn', label: 'China', flag: '🇨🇳' },
        'global-us':       { code: 'us', label: 'US', flag: '🇺🇸' }
    },

    // Vendor-prefix fallback for models not in any country category
    _VENDOR_COUNTRY_FALLBACK: [
        ['openai/', 'us', 'US', '🇺🇸'],
        ['anthropic/', 'us', 'US', '🇺🇸'],
        ['google/', 'us', 'US', '🇺🇸'],
        ['google-deepmind/', 'us', 'US', '🇺🇸'],
        ['deepmind/', 'uk', 'UK', '🇬🇧'],
        ['meta/', 'us', 'US', '🇺🇸'],
        ['microsoft/', 'us', 'US', '🇺🇸'],
        ['nvidia/', 'us', 'US', '🇺🇸'],
        ['ibm/', 'us', 'US', '🇺🇸'],
        ['stanford/', 'us', 'US', '🇺🇸'],
        ['stanford-emily/', 'us', 'US', '🇺🇸'],
        ['mit/', 'us', 'US', '🇺🇸'],
        ['mit-mimic/', 'us', 'US', '🇺🇸'],
        ['mit-mediallab/', 'us', 'US', '🇺🇸'],
        ['nih/', 'us', 'US', '🇺🇸'],
        ['ncbi-nlm/', 'us', 'US', '🇺🇸'],
        ['ucsd/', 'us', 'US', '🇺🇸'],
        ['ucl/', 'uk', 'UK', '🇬🇧'],
        ['imperial/', 'uk', 'UK', '🇬🇧'],
        ['moorfields/', 'uk', 'UK', '🇬🇧'],
        ['nhs-england/', 'uk', 'UK', '🇬🇧'],
        ['epfl/', 'eu-other', 'EU (other)', '🇪🇺'],
        ['biomistral/', 'fr', 'France', '🇫🇷'],
        ['mistral/', 'fr', 'France', '🇫🇷'],
        ['owkin/', 'fr', 'France', '🇫🇷'],
        ['raidium/', 'fr', 'France', '🇫🇷'],
        ['dkfz-embl/', 'de', 'Germany', '🇩🇪'],
        ['aignostics-mayo/', 'de', 'Germany', '🇩🇪'],
        ['charite/', 'de', 'Germany', '🇩🇪'],
        ['tum/', 'de', 'Germany', '🇩🇪'],
        ['siemens-healthineers/', 'de', 'Germany', '🇩🇪'],
        ['hpai-bsc/', 'eu-other', 'EU (other)', '🇪🇺'],
        ['m42-uae/', 'ae', 'UAE', '🇦🇪'],
        ['m42-health/', 'ae', 'UAE', '🇦🇪'],
        ['tii-uae/', 'ae', 'UAE', '🇦🇪'],
        ['mbzuai-oryx/', 'ae', 'UAE', '🇦🇪'],
        ['mbzuai/', 'ae', 'UAE', '🇦🇪'],
        ['ihis-singapore/', 'sg', 'Singapore', '🇸🇬'],
        ['ai-singapore/', 'sg', 'Singapore', '🇸🇬'],
        ['ai-singapore-mlb/', 'sg', 'Singapore', '🇸🇬'],
        ['fractal/', 'in', 'India', '🇮🇳'],
        ['ai4bharat/', 'in', 'India', '🇮🇳'],
        ['azmed/', 'in', 'India', '🇮🇳'],
        ['freedomintelligence/', 'cn', 'China', '🇨🇳'],
        ['shanghai-ai-lab/', 'cn', 'China', '🇨🇳'],
        ['openmedlab/', 'cn', 'China', '🇨🇳'],
        ['magic-ai4med/', 'cn', 'China', '🇨🇳'],
        ['alibaba-damo/', 'cn', 'China', '🇨🇳'],
        ['tencent/', 'cn', 'China', '🇨🇳'],
        ['baidu/', 'cn', 'China', '🇨🇳'],
        ['thudm/', 'cn', 'China', '🇨🇳'],
        ['thu-coai/', 'cn', 'China', '🇨🇳'],
        ['scutcyr/', 'cn', 'China', '🇨🇳'],
        ['openi-cn/', 'cn', 'China', '🇨🇳'],
        ['iflytek/', 'cn', 'China', '🇨🇳'],
        ['chaoyi-wu/', 'cn', 'China', '🇨🇳'],
        ['openbmb/', 'cn', 'China', '🇨🇳'],
        ['smartlab/', 'cn', 'China', '🇨🇳'],
        ['elyza/', 'jp', 'Japan', '🇯🇵'],
        ['cyberagent/', 'jp', 'Japan', '🇯🇵'],
        ['univ-tokyo/', 'jp', 'Japan', '🇯🇵'],
        ['stockmark/', 'jp', 'Japan', '🇯🇵'],
        ['preferred-networks/', 'jp', 'Japan', '🇯🇵'],
        ['rikkyo/', 'jp', 'Japan', '🇯🇵'],
        ['snuh-naver/', 'kr', 'Korea', '🇰🇷'],
        ['snuh/', 'kr', 'Korea', '🇰🇷'],
        ['lunit/', 'kr', 'Korea', '🇰🇷'],
        ['vuno/', 'kr', 'Korea', '🇰🇷'],
        ['kakao-healthcare/', 'kr', 'Korea', '🇰🇷'],
        ['kaist/', 'kr', 'Korea', '🇰🇷'],
        ['vector/', 'ca', 'Canada', '🇨🇦'],
        ['mcgill-mila/', 'ca', 'Canada', '🇨🇦'],
        ['tcairem/', 'ca', 'Canada', '🇨🇦'],
        ['monash/', 'au', 'Australia', '🇦🇺'],
        ['bowang-lab/', 'ca', 'Canada', '🇨🇦'],
        ['hippocratic-ai/', 'us', 'US', '🇺🇸'],
        ['mahmoodlab/', 'us', 'US', '🇺🇸'],
        ['paige-ai/', 'us', 'US', '🇺🇸'],
        ['echonet/', 'us', 'US', '🇺🇸'],
        ['saama/', 'us', 'US', '🇺🇸'],
        ['phys-intelligence/', 'us', 'US', '🇺🇸'],
        ['duke/', 'us', 'US', '🇺🇸'],
        ['ufl-nvidia/', 'us', 'US', '🇺🇸'],
        ['yale/', 'us', 'US', '🇺🇸'],
        ['harvard/', 'us', 'US', '🇺🇸'],
        ['rad-onc/', 'us', 'US', '🇺🇸'],
        ['ziya/', 'us', 'US', '🇺🇸'],
        ['together-ai/', 'us', 'US', '🇺🇸'],
        ['boltz-ai/', 'us', 'US', '🇺🇸'],
        ['chai-discovery/', 'us', 'US', '🇺🇸'],
        ['ipd/', 'us', 'US', '🇺🇸'],
        ['openfold/', 'us', 'US', '🇺🇸'],
        ['msr-asia/', 'cn', 'China', '🇨🇳'],
        ['absci/', 'us', 'US', '🇺🇸'],
        ['isomorphic/', 'uk', 'UK', '🇬🇧'],
        ['valence-labs/', 'ca', 'Canada', '🇨🇦'],
        ['lamgen/', 'cn', 'China', '🇨🇳']
    ],

    _extractParamsB: function(modelName, modelId) {
        if (modelId && this.KNOWN_PARAMS_MED && this.KNOWN_PARAMS_MED[modelId] != null) {
            return this.KNOWN_PARAMS_MED[modelId];
        }
        if (modelId && this.KNOWN_PARAMS_MED && Object.prototype.hasOwnProperty.call(this.KNOWN_PARAMS_MED, modelId)) {
            return null;  // explicitly unknown
        }
        if (!modelName) return null;
        var m = modelName.match(/(\d+(?:\.\d+)?)\s*B\b/gi);
        if (!m) return null;
        var nums = m.map(function(s) { var n = parseFloat(s); return isNaN(n) ? null : n; }).filter(function(n) { return n != null; });
        return nums.length ? Math.max.apply(null, nums) : null;
    },

    _bestScoreFor: function(mid) {
        var best = 0;
        var idx = (typeof App !== 'undefined' && App.getScoreIndex) ? App.getScoreIndex() : null;
        if (idx && idx.byModel) {
            var rows = idx.byModel[mid] || [];
            for (var i = 0; i < rows.length; i++) {
                var v = rows[i].value;
                if (typeof v === 'number' && v > best) best = v;
            }
        } else {
            this._scores.forEach(function(s) {
                if (s.model_id === mid && typeof s.value === 'number' && s.value > best) best = s.value;
            });
        }
        return best > 0 ? best : null;
    },

    _dateToTs: function(yyyyMm) {
        if (!yyyyMm) return null;
        var parts = String(yyyyMm).split('-');
        var y = parseInt(parts[0], 10);
        if (isNaN(y)) return null;
        var mo = parts.length > 1 ? parseInt(parts[1], 10) : 6;
        if (isNaN(mo)) mo = 6;
        return new Date(Date.UTC(y, mo - 1, 15)).getTime();
    },

    _countryOf: function(mid) {
        // Country is decided first by category membership, then vendor-prefix.
        var cat = this._categoryOf(mid);
        if (cat && this._COUNTRY_BY_CATEGORY_CODE[cat.code]) return this._COUNTRY_BY_CATEGORY_CODE[cat.code];
        var fb = this._VENDOR_COUNTRY_FALLBACK;
        for (var i = 0; i < fb.length; i++) {
            if (mid.indexOf(fb[i][0]) === 0) return { code: fb[i][1], label: fb[i][2], flag: fb[i][3] };
        }
        return { code: 'other', label: 'Other', flag: '·' };
    },

    _renderTimeline: function() {
        var el = document.getElementById('med-timeline');
        if (!el || typeof echarts === 'undefined') return;
        var prev = echarts.getInstanceByDom(el);
        if (prev) prev.dispose();
        Array.prototype.slice.call(el.children).forEach(function(child) {
            var ci = echarts.getInstanceByDom(child);
            if (ci) ci.dispose();
        });
        el.textContent = '';
        var self = this;

        var period = (document.getElementById('med-timeline-period') || {}).value || 'all';
        var yMode = (document.getElementById('med-timeline-y-mode') || {}).value || 'params-log';

        // Country palette — distinct colors per nation
        var countryColors = {
            'kr': '#03c75a', 'jp': '#bc002d', 'de': '#000000', 'fr': '#0055a4',
            'uk': '#012169', 'ca': '#ff0000', 'in': '#ff9933', 'ae': '#00732f',
            'sg': '#ed2939', 'cn': '#de2910', 'us': '#3c3b6e', 'eu-other': '#003399',
            'au': '#012169', 'other': '#94a3b8'
        };
        // Country display order — matches user's prompt sequence
        var countryOrder = ['cn','jp','fr','ae','sg','us','de','uk','ca','in','kr','eu-other','au','other'];

        // Build only models that belong to a medical category (exclude pure
        // frontier baselines unless they're in 'global-us')
        var allMedicalIds = {};
        this.CATEGORIES.forEach(function(cat) {
            cat.models.forEach(function(mid) { allMedicalIds[mid] = true; });
        });

        var UNKNOWN_PARAMS_Y = 0.05;
        var pointsByCountry = {};
        var countryLabel = {};
        var totalKept = 0, totalUnknownParams = 0;
        var totalAvailable = 0;

        this._models.forEach(function(model) {
            var mid = model.id;
            if (!allMedicalIds[mid]) return;
            totalAvailable++;
            var date = model.release_date || model.released_at;
            if (!date) return;

            var year = String(date).slice(0, 4);
            if (period !== 'all') {
                if (period === 'pre-2024') {
                    if (parseInt(year, 10) >= 2024) return;
                } else if (year !== period) return;
            }

            var country = self._countryOf(mid);
            var paramsB = self._extractParamsB(model.name, mid);
            var bestScore = self._bestScoreFor(mid);
            var ts = self._dateToTs(date);
            if (ts == null) return;

            var yVal = null, isUnknownPlaceholder = false;
            if (yMode === 'params-log' || yMode === 'params-linear') {
                if (paramsB == null) {
                    yVal = UNKNOWN_PARAMS_Y;
                    isUnknownPlaceholder = true;
                    totalUnknownParams++;
                } else {
                    yVal = paramsB;
                }
            } else if (yMode === 'best-score') {
                if (bestScore == null) return;
                yVal = bestScore;
            }

            var symbolSize = paramsB ? Math.max(8, Math.min(32, Math.sqrt(paramsB) * 2.4)) : 8;

            if (!pointsByCountry[country.code]) pointsByCountry[country.code] = [];
            countryLabel[country.code] = country.flag + ' ' + country.label;
            pointsByCountry[country.code].push({
                value: [ts, yVal, mid, model.name, date, paramsB, bestScore, country.flag + ' ' + country.label],
                symbolSize: symbolSize,
                itemStyle: isUnknownPlaceholder ? { opacity: 0.4, borderColor: '#0b0f17', borderWidth: 1 } : null
            });
            totalKept++;
        });

        var seriesData = [];
        var legendNames = [];
        countryOrder.forEach(function(code) {
            var pts = pointsByCountry[code];
            if (!pts || pts.length === 0) return;
            var color = countryColors[code] || '#94a3b8';
            pts.forEach(function(p) {
                if (!p.itemStyle) {
                    p.itemStyle = { color: color, opacity: 0.82, borderColor: '#0b0f17', borderWidth: 1 };
                } else if (!p.itemStyle.color) {
                    p.itemStyle.color = color;
                }
            });
            legendNames.push(countryLabel[code]);
            seriesData.push({
                name: countryLabel[code],
                type: 'scatter',
                data: pts,
                itemStyle: { color: color, opacity: 0.82, borderColor: '#0b0f17', borderWidth: 1 },
                emphasis: { focus: 'series', itemStyle: { borderColor: '#fff', borderWidth: 2, opacity: 1 } }
            });
        });

        if (seriesData.length === 0) {
            var empty = document.createElement('p');
            empty.className = 'text-sm text-gray-500 italic';
            empty.textContent = '— 선택한 기간에 표시할 medical 모델이 없습니다';
            el.appendChild(empty);
            return;
        }

        var yAxisName, yAxisType, yAxisLabel;
        if (yMode === 'params-log') {
            yAxisName = '파라미터 (B) — log scale, 미공개=하단';
            yAxisType = 'log';
            yAxisLabel = function(v) { if (v <= UNKNOWN_PARAMS_Y * 1.5) return '?'; return v + 'B'; };
        } else if (yMode === 'params-linear') {
            yAxisName = '파라미터 (B) — linear';
            yAxisType = 'value';
            yAxisLabel = function(v) { return v + 'B'; };
        } else {
            yAxisName = 'Best benchmark score';
            yAxisType = 'value';
            yAxisLabel = function(v) { return v.toFixed(0); };
        }

        var coverage = document.createElement('p');
        coverage.className = 'text-xs text-gray-500 mb-2';
        coverage.textContent = '표시 중: ' + totalKept + ' / ' + totalAvailable + ' medical 모델'
            + (totalUnknownParams > 0 && yMode.indexOf('params') === 0
                ? ' · 그 중 ' + totalUnknownParams + '개는 파라미터 미공개 (y=하단 마커)' : '');
        el.appendChild(coverage);

        var host = document.createElement('div');
        host.style.height = 'calc(100% - 24px)';
        el.appendChild(host);

        var chart = echarts.init(host);
        chart.setOption({
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'item',
                formatter: function(p) {
                    var v = p.value;
                    var lines = [
                        '<strong>' + v[3] + '</strong>',
                        '국가: ' + v[7],
                        '출시: ' + v[4]
                    ];
                    if (v[5] != null) lines.push('파라미터: ~' + v[5] + 'B');
                    else if (yMode.indexOf('params') === 0) lines.push('파라미터: <em>미공개</em>');
                    if (v[6] != null) lines.push('Best 벤치마크: ' + v[6].toFixed(1));
                    return lines.join('<br/>');
                }
            },
            legend: {
                data: legendNames,
                textStyle: { color: Theme.textMuted, fontSize: 10 },
                top: 0, type: 'scroll',
                pageTextStyle: { color: Theme.textMuted, fontSize: 10 }
            },
            grid: { left: 8, right: 32, bottom: 50, top: 50, containLabel: true },
            xAxis: {
                type: 'time', name: '출시일',
                nameTextStyle: { color: Theme.textMuted, fontSize: 10 },
                axisLabel: { color: Theme.textMuted, fontSize: 10 },
                axisLine: { lineStyle: { color: Theme.borderStrong } },
                splitLine: { lineStyle: { color: Theme.border, opacity: 0.3 } }
            },
            yAxis: {
                type: yAxisType, name: yAxisName,
                nameTextStyle: { color: Theme.textMuted, fontSize: 10 },
                axisLabel: { color: Theme.textMuted, fontSize: 10, formatter: yAxisLabel },
                axisLine: { lineStyle: { color: Theme.borderStrong } },
                splitLine: { lineStyle: { color: Theme.border, opacity: 0.3 } }
            },
            dataZoom: [
                { type: 'inside', xAxisIndex: 0, yAxisIndex: 0 },
                { type: 'slider', xAxisIndex: 0, height: 14, bottom: 8, textStyle: { color: Theme.textMuted, fontSize: 9 } }
            ],
            series: seriesData
        });
        chart.on('click', function(p) {
            if (p && p.value && p.value[2] && typeof Modal !== 'undefined' && Modal.showModel) {
                Modal.showModel(p.value[2]);
            }
        });
        window.addEventListener('resize', function() { chart.resize(); });
    },

    _renderRadar: function() {
        var el = document.getElementById('med-radar');
        if (!el || typeof echarts === 'undefined') return;
        var existing = echarts.getInstanceByDom(el);
        if (existing) existing.dispose();

        var self = this;
        // Pick top-6 clinical-LLM-eligible models by HealthBench Pro then MedQA
        var allBids = ['healthbench_professional', 'healthbench', 'medqa_usmle', 'medmcqa', 'pubmedqa', 'mmlu_clinical', 'medxpertqa', 'medxpertqa_text'];
        var modelScoreSums = {};
        this._models.forEach(function(m) {
            var sum = 0, cnt = 0;
            allBids.forEach(function(bid) {
                var v = self._getScore(m.id, bid);
                if (v != null) { sum += v; cnt++; }
            });
            if (cnt >= 2) modelScoreSums[m.id] = sum / cnt;
        });
        var top = Object.keys(modelScoreSums).sort(function(a, b) {
            return modelScoreSums[b] - modelScoreSums[a];
        }).slice(0, 6);
        if (top.length < 2) {
            el.textContent = '';
            return;
        }

        var indicators = allBids.map(function(bid) {
            var b = self._getBenchmark(bid);
            return { name: b ? b.name : bid, max: 100 };
        });

        var series = top.map(function(mid) {
            var m = self._getModel(mid);
            return {
                name: m ? m.name : mid,
                value: allBids.map(function(bid) { return self._getScore(mid, bid) || 0; })
            };
        });

        var palette = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
        var chart = echarts.init(el, null, { renderer: 'canvas' });
        chart.setOption({
            backgroundColor: 'transparent',
            color: palette,
            tooltip: {},
            legend: {
                data: series.map(function(s) { return s.name; }),
                textStyle: { color: '#9ca3af', fontSize: 11 },
                bottom: 0
            },
            radar: {
                indicator: indicators,
                splitLine: { lineStyle: { color: '#374151' } },
                splitArea: { areaStyle: { color: ['rgba(31,41,55,0.3)', 'rgba(17,24,39,0.3)'] } },
                axisName: { color: '#9ca3af', fontSize: 11 }
            },
            series: [{ type: 'radar', data: series, symbolSize: 4, areaStyle: { opacity: 0.15 } }]
        });
        window.addEventListener('resize', function() { chart.resize(); });
    },

    // ========================================================================
    // Medical AI Release Timeline — Month-Column SVG Infographic
    // Per timeline-infographic skill: vanilla SVG, 4-corner card layout,
    // variable column widths, no truncation, no overflow.
    // ========================================================================
    _MONTH_COLORS: [
        '#3b82f6', '#8b5cf6', '#ec4899', '#f97316', '#10b981', '#0ea5e9',
        '#14b8a6', '#84cc16', '#eab308', '#f43f5e', '#a855f7', '#06b6d4'
    ],
    _COUNTRY_MAP: {
        'openai': ['United States', '🇺🇸'], 'anthropic': ['United States', '🇺🇸'],
        'google': ['United States', '🇺🇸'], 'google-deepmind': ['United Kingdom', '🇬🇧'],
        'deepmind': ['United Kingdom', '🇬🇧'], 'meta': ['United States', '🇺🇸'],
        'microsoft': ['United States', '🇺🇸'], 'nvidia': ['United States', '🇺🇸'],
        'allenai': ['United States', '🇺🇸'], 'apple': ['United States', '🇺🇸'],
        'ibm': ['United States', '🇺🇸'], 'amazon': ['United States', '🇺🇸'],
        'stanford': ['United States', '🇺🇸'], 'mit': ['United States', '🇺🇸'],
        'jameel-clinic': ['United States', '🇺🇸'], 'boltz-ai': ['United States', '🇺🇸'],
        'cohere': ['Canada', '🇨🇦'], 'vector': ['Canada', '🇨🇦'],
        'mistral': ['France', '🇫🇷'], 'biomistral': ['France', '🇫🇷'], 'cnrs': ['France', '🇫🇷'],
        'nhs': ['United Kingdom', '🇬🇧'], 'imperial': ['United Kingdom', '🇬🇧'],
        'dkfz': ['Germany', '🇩🇪'], 'siemens-healthineers': ['Germany', '🇩🇪'],
        'alibaba': ['China', '🇨🇳'], 'deepseek': ['China', '🇨🇳'], 'baidu': ['China', '🇨🇳'],
        'tencent': ['China', '🇨🇳'], 'moonshot': ['China', '🇨🇳'], 'zhipu': ['China', '🇨🇳'],
        'xiaomi': ['China', '🇨🇳'], 'huawei': ['China', '🇨🇳'], 'huatuo': ['China', '🇨🇳'],
        'pharmaron': ['China', '🇨🇳'],
        'lg': ['Korea', '🇰🇷'], 'kakao': ['Korea', '🇰🇷'], 'naver': ['Korea', '🇰🇷'],
        'kt': ['Korea', '🇰🇷'], 'skt': ['Korea', '🇰🇷'], 'upstage': ['Korea', '🇰🇷'],
        'snuh': ['Korea', '🇰🇷'], 'lunit': ['Korea', '🇰🇷'],
        'kakao-healthcare': ['Korea', '🇰🇷'], 'samsung-medison': ['Korea', '🇰🇷'],
        'medkaist': ['Korea', '🇰🇷'], 'lunit-medscale': ['Korea', '🇰🇷'],
        'elyza': ['Japan', '🇯🇵'], 'rinna': ['Japan', '🇯🇵'],
        'preferred-networks': ['Japan', '🇯🇵'],
        'm42': ['UAE', '🇦🇪'], 'tii': ['UAE', '🇦🇪'], 'falcon': ['UAE', '🇦🇪'],
        'synapxe': ['Singapore', '🇸🇬'], 'ai-singapore': ['Singapore', '🇸🇬'],
        'vaidya': ['India', '🇮🇳'], 'sarvam': ['India', '🇮🇳'],
        'aalto': ['Finland', '🇫🇮']
    },

    _countryForMid: function(mid) {
        var org = mid.split('/')[0];
        return this._COUNTRY_MAP[org] || ['International', '🌐'];
    },

    _licenseColors: function(t) {
        if (t === 'open-source') return { bg: '#eff6ff', fg: '#1d4ed8' };
        if (t === 'open-weight') return { bg: '#f0fdf4', fg: '#15803d' };
        return { bg: '#fef2f2', fg: '#b91c1c' }; // proprietary or default
    },

    _vendorColor: function(name) {
        // Hash vendor name to a stable accent color
        var h = 0;
        for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffff;
        var hue = h % 360;
        return 'hsl(' + hue + ', 55%, 45%)';
    },

    _bucketMedicalByMonth: function(monthsBack) {
        var self = this;
        // Collect medical model IDs from CATEGORIES
        var medicalIds = {};
        this.CATEGORIES.forEach(function(cat) {
            cat.models.forEach(function(mid) { medicalIds[mid] = true; });
        });

        var now = new Date();
        var buckets = [];
        for (var i = monthsBack - 1; i >= 0; i--) {
            var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            var ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
            buckets.push({
                ym: ym,
                month: d.getMonth(),
                year: d.getFullYear(),
                label: d.toLocaleString('en-US', { month: 'short' }) + ' ' + d.getFullYear(),
                shortLabel: d.toLocaleString('en-US', { month: 'short' }),
                color: this._MONTH_COLORS[d.getMonth()],
                entries: []
            });
        }
        var ymIdx = {};
        buckets.forEach(function(b, i) { ymIdx[b.ym] = i; });

        this._models.forEach(function(model) {
            if (!medicalIds[model.id]) return;
            // Use release_date OR released_at — both formats appear in metadata
            // (release_date covers 65 medical models; released_at covers 207).
            var date = model.release_date || model.released_at;
            if (!date) return;
            var ym = String(date).slice(0, 7);
            if (!(ym in ymIdx)) return;
            var co = self._countryForMid(model.id);
            buckets[ymIdx[ym]].entries.push({
                date: date, id: model.id, name: model.name || model.id,
                vendor: model.vendor || '', type: model.type || 'proprietary',
                country: co[0], flag: co[1]
            });
        });

        buckets.forEach(function(b) {
            b.entries.sort(function(a, c) { return a.date.localeCompare(c.date); });
        });
        return buckets;
    },

    _subColsForMonth: function(n) {
        if (n <= 5) return 1;
        if (n <= 10) return 2;
        if (n <= 15) return 3;
        if (n <= 20) return 4;
        if (n <= 28) return 5;
        if (n <= 36) return 6;
        if (n <= 48) return 7;
        return 8;
    },

    _renderTimelineInfographic: function() {
        var host = document.getElementById('med-timeline-infographic-host');
        if (!host) return;
        host.textContent = '';

        // Window selector — 3 / 6 / 12 months (default 12)
        var monthsSel = document.getElementById('med-ti-months');
        var sel = monthsSel ? monthsSel.value : '12';
        var MONTHS_BACK = parseInt(sel, 10);
        var buckets = this._bucketMedicalByMonth(MONTHS_BACK);
        // Drop empty trailing buckets at left to compact view? Keep all for consistency.

        var totalEvents = buckets.reduce(function(a, b) { return a + b.entries.length; }, 0);
        if (totalEvents === 0) {
            var msg = document.createElement('div');
            msg.className = 'p-8 text-sm text-gray-500';
            msg.textContent = '데이터 없음 (지난 ' + MONTHS_BACK + '개월 의료 AI 모델 release_date 없음)';
            host.appendChild(msg);
            return;
        }

        // Layout constants
        var PAD_LEFT = 40, PAD_RIGHT = 40, PAD_TOP = 90, PAD_BOTTOM = 80;
        var HEADER_PILL_H = 28, HEADER_GAP = 8;
        var AXIS_GAP = 36;
        var CARD_W_BASE = 220, CARD_H = 80, SUBCOL_GAP = 6, CARD_GAP = 8;
        var COL_GAP = 14;

        // Compute sub-columns per bucket + width
        var maxStack = 0;
        buckets.forEach(function(b) {
            b.subCols = this._subColsForMonth(b.entries.length);
            b.width = b.subCols * CARD_W_BASE + (b.subCols - 1) * SUBCOL_GAP;
            var stack = Math.ceil(b.entries.length / Math.max(1, b.subCols));
            if (stack > maxStack) maxStack = stack;
        }, this);

        // SVG dimensions
        var colsWidth = buckets.reduce(function(a, b) { return a + b.width; }, 0);
        var SVG_W = PAD_LEFT + colsWidth + (buckets.length - 1) * COL_GAP + PAD_RIGHT;
        var contentH = PAD_TOP + HEADER_PILL_H + HEADER_GAP + AXIS_GAP +
                       maxStack * CARD_H + (maxStack - 1) * CARD_GAP + PAD_BOTTOM;
        var SVG_H = Math.max(600, contentH);

        // Build SVG
        var SVG_NS = 'http://www.w3.org/2000/svg';
        var svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 ' + SVG_W + ' ' + SVG_H);
        svg.setAttribute('width', '100%');
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.style.display = 'block';
        svg.style.height = 'auto';

        function el(name, attrs, text) {
            var e = document.createElementNS(SVG_NS, name);
            if (attrs) Object.keys(attrs).forEach(function(k) { e.setAttribute(k, attrs[k]); });
            if (text !== undefined && text !== null) e.textContent = String(text);
            return e;
        }

        // Background
        svg.appendChild(el('rect', { x: 0, y: 0, width: SVG_W, height: SVG_H, fill: '#ffffff' }));

        // Title
        svg.appendChild(el('text', {
            x: SVG_W / 2, y: 40, 'text-anchor': 'middle',
            'font-family': 'system-ui, -apple-system, sans-serif', 'font-size': 22,
            'font-weight': 700, fill: '#0f172a'
        }, 'Medical AI Model Release Timeline'));
        svg.appendChild(el('text', {
            x: SVG_W / 2, y: 64, 'text-anchor': 'middle',
            'font-family': 'system-ui, -apple-system, sans-serif', 'font-size': 13,
            fill: '#475569'
        }, 'Last ' + MONTHS_BACK + ' months · ' + totalEvents + ' models · color-coded by release month'));

        // Compute column x-positions
        var x = PAD_LEFT;
        var axisY = PAD_TOP + HEADER_PILL_H + HEADER_GAP;
        buckets.forEach(function(b, i) {
            b.x = x;
            b.cx = x + b.width / 2;
            x += b.width + COL_GAP;
        });

        // Main axis line
        svg.appendChild(el('line', {
            x1: PAD_LEFT, y1: axisY, x2: SVG_W - PAD_RIGHT, y2: axisY,
            stroke: '#cbd5e1', 'stroke-width': 2
        }));

        // Header pills + axis nodes + connectors
        buckets.forEach(function(b) {
            // Header pill
            var pillW = Math.min(b.width, 180);
            svg.appendChild(el('rect', {
                x: b.cx - pillW / 2, y: PAD_TOP, width: pillW, height: HEADER_PILL_H,
                rx: 8, fill: b.color
            }));
            svg.appendChild(el('text', {
                x: b.cx, y: PAD_TOP + HEADER_PILL_H / 2 + 4, 'text-anchor': 'middle',
                'font-family': 'system-ui', 'font-size': 11, 'font-weight': 700, fill: '#ffffff'
            }, b.shortLabel + " '" + String(b.year).slice(2) + ' · ' + b.entries.length));

            // Axis node
            svg.appendChild(el('circle', {
                cx: b.cx, cy: axisY, r: 6, fill: b.color, stroke: '#ffffff', 'stroke-width': 2
            }));

            // Render cards
            var firstCardY = axisY + AXIS_GAP;
            var subColW = (b.width - (b.subCols - 1) * SUBCOL_GAP) / b.subCols;
            b.entries.forEach(function(entry, idx) {
                var col = Math.floor(idx / Math.ceil(b.entries.length / b.subCols));
                var row = idx % Math.ceil(b.entries.length / b.subCols);
                var cx = b.x + col * (subColW + SUBCOL_GAP);
                var cy = firstCardY + row * (CARD_H + CARD_GAP);

                // First-in-column dotted connector
                if (row === 0) {
                    svg.appendChild(el('line', {
                        x1: cx + subColW / 2, y1: axisY + 6, x2: cx + subColW / 2, y2: cy,
                        stroke: b.color, 'stroke-width': 1, 'stroke-dasharray': '3,3'
                    }));
                }

                // Card background
                var card = el('rect', {
                    x: cx, y: cy, width: subColW, height: CARD_H, rx: 6,
                    fill: '#ffffff', stroke: '#e2e8f0', 'stroke-width': 1
                });
                svg.appendChild(card);
                // Accent stripe
                svg.appendChild(el('rect', {
                    x: cx, y: cy, width: 4, height: CARD_H, rx: 2, fill: b.color
                }));

                // Vendor logo tile (top-left, 36×36 inside card padding 10)
                var vColor = (function(v){ var h=0; for(var i=0;i<v.length;i++) h=(h*31+v.charCodeAt(i))&0xffff; return 'hsl('+(h%360)+',55%,45%)'; })(entry.vendor || 'X');
                svg.appendChild(el('rect', {
                    x: cx + 12, y: cy + 10, width: 32, height: 32, rx: 6, fill: vColor
                }));
                svg.appendChild(el('text', {
                    x: cx + 12 + 16, y: cy + 10 + 22, 'text-anchor': 'middle',
                    'font-family': 'system-ui', 'font-size': 14, 'font-weight': 700, fill: '#ffffff'
                }, (entry.vendor || '?').charAt(0).toUpperCase()));

                // Date (top-right)
                var mmdd = entry.date.slice(5).replace('-', '.');
                svg.appendChild(el('text', {
                    x: cx + subColW - 12, y: cy + 22, 'text-anchor': 'end',
                    'font-family': 'system-ui', 'font-size': 13, 'font-weight': 700, fill: b.color
                }, mmdd));

                // Model name (centered, vendor-prefix stripped, 26-char truncate)
                var nameClean = (entry.name || entry.id).replace(/^[^/]+\//, '');
                if (nameClean.length > 30) nameClean = nameClean.slice(0, 28) + '…';
                var nameText = el('text', {
                    x: cx + 52, y: cy + 28, 'font-family': 'system-ui',
                    'font-size': 12, 'font-weight': 600, fill: '#0f172a'
                }, nameClean);
                nameText.appendChild(el('title', null, entry.name + ' (' + entry.id + ')'));
                svg.appendChild(nameText);

                // Vendor (smaller, slate)
                svg.appendChild(el('text', {
                    x: cx + 52, y: cy + 42, 'font-family': 'system-ui',
                    'font-size': 10, fill: '#64748b'
                }, entry.vendor || ''));

                // License pill (bottom-left)
                var lc = this._licenseColors(entry.type);
                var lLabel = (entry.type || 'prop').toString();
                var pillTextW = lLabel.length * 6 + 12;
                svg.appendChild(el('rect', {
                    x: cx + 12, y: cy + CARD_H - 22, width: pillTextW, height: 16, rx: 8,
                    fill: lc.bg
                }));
                svg.appendChild(el('text', {
                    x: cx + 12 + pillTextW / 2, y: cy + CARD_H - 10, 'text-anchor': 'middle',
                    'font-family': 'system-ui', 'font-size': 9, 'font-weight': 600, fill: lc.fg
                }, lLabel));

                // Country name (mid-bottom)
                var countryX = cx + 12 + pillTextW + 8;
                var flagTileX = cx + subColW - 36;
                var maxCountryW = flagTileX - countryX - 6;
                var cnLabel = entry.country;
                while (cnLabel.length > 4 && cnLabel.length * 5.5 > maxCountryW) {
                    cnLabel = cnLabel.slice(0, -1);
                }
                if (cnLabel !== entry.country) cnLabel = cnLabel.slice(0, -1) + '…';
                svg.appendChild(el('text', {
                    x: countryX, y: cy + CARD_H - 10, 'font-family': 'system-ui',
                    'font-size': 9, fill: '#475569'
                }, cnLabel));

                // Flag tile (bottom-right)
                svg.appendChild(el('rect', {
                    x: flagTileX, y: cy + CARD_H - 32, width: 24, height: 24, rx: 4,
                    fill: '#f8fafc'
                }));
                svg.appendChild(el('text', {
                    x: flagTileX + 12, y: cy + CARD_H - 14, 'text-anchor': 'middle',
                    'font-family': 'system-ui', 'font-size': 16
                }, entry.flag));

                // Invisible click rect
                var clickRect = el('rect', {
                    x: cx, y: cy, width: subColW, height: CARD_H, fill: 'transparent',
                    style: 'cursor:pointer'
                });
                clickRect.addEventListener('click', (function(mid) {
                    return function() {
                        if (typeof Modal !== 'undefined' && Modal.showModel) Modal.showModel(mid);
                    };
                })(entry.id));
                svg.appendChild(clickRect);
            }, this);
        }, this);

        // Footer (3-element 2-row attribution)
        var footerY = SVG_H - PAD_BOTTOM + 30;
        svg.appendChild(el('text', {
            x: PAD_LEFT, y: footerY, 'font-family': 'system-ui',
            'font-size': 12, 'font-weight': 600, fill: '#475569'
        }, 'Author: SOTA Dashboard · hollobit@etri.re.kr'));
        svg.appendChild(el('text', {
            x: PAD_LEFT, y: footerY + 16, 'font-family': 'system-ui',
            'font-size': 11, fill: '#94a3b8'
        }, 'Source: https://hollobit.github.io/SOTA/ · data verified against vendor model cards + papers'));
        var todayStr = new Date().toISOString().slice(0, 10);
        svg.appendChild(el('text', {
            x: SVG_W - PAD_RIGHT, y: footerY + 16, 'text-anchor': 'end',
            'font-family': 'system-ui', 'font-size': 11, fill: '#94a3b8'
        }, 'Generated ' + todayStr));

        host.appendChild(svg);
        // Cache state for download handlers
        this._timelineInfographicData = buckets;
        this._timelineInfographicSvg = svg;
    },

    _downloadTimelineInfographic: function(fmt) {
        var svg = this._timelineInfographicSvg;
        if (!svg) return;
        var filename = 'medical-ai-timeline-' + new Date().toISOString().slice(0, 10);

        function triggerDownload(url, name) {
            var a = document.createElement('a');
            a.href = url; a.download = name;
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
        }

        if (fmt === 'svg') {
            var svgStr = new XMLSerializer().serializeToString(svg);
            var blob = new Blob([svgStr], { type: 'image/svg+xml' });
            triggerDownload(URL.createObjectURL(blob), filename + '.svg');
        } else if (fmt === 'png') {
            var viewBox = svg.getAttribute('viewBox').split(/\s+/);
            var nativeW = parseFloat(viewBox[2]), nativeH = parseFloat(viewBox[3]);
            var svgStr2 = new XMLSerializer().serializeToString(svg);
            var img = new Image();
            var url = URL.createObjectURL(new Blob([svgStr2], { type: 'image/svg+xml' }));
            img.onload = function() {
                var canvas = document.createElement('canvas');
                canvas.width = nativeW * 2; canvas.height = nativeH * 2;
                var ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                canvas.toBlob(function(blob) {
                    triggerDownload(URL.createObjectURL(blob), filename + '.png');
                }, 'image/png');
                URL.revokeObjectURL(url);
            };
            img.src = url;
        } else if (fmt === 'csv') {
            var rows = [['date', 'id', 'name', 'vendor', 'country', 'type']];
            (this._timelineInfographicData || []).forEach(function(b) {
                b.entries.forEach(function(e) {
                    rows.push([e.date, e.id, e.name, e.vendor, e.country, e.type]);
                });
            });
            var csv = rows.map(function(r) {
                return r.map(function(v) {
                    v = String(v || '');
                    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
                }).join(',');
            }).join('\n');
            var blob = new Blob([csv], { type: 'text/csv' });
            triggerDownload(URL.createObjectURL(blob), filename + '.csv');
        }
    }
};
