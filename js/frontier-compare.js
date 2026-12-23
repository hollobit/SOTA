/**
 * Frontier Compare tab: heatmap + radar + bar chart
 * comparing latest frontier models on core benchmarks from PDF System Cards.
 */
var FrontierCompare = {
    // Core benchmarks appearing in 2+ system cards or frontier launch comparisons,
    // grouped by category. Ordered roughly by frequency of cross-vendor citation
    // so the leftmost columns in the heatmap are the most-compared benchmarks.
    CORE_BENCHMARKS: {
        reasoning: [
            'gpqa_diamond', 'hle', 'mmlu_pro', 'mmlu_pro_aa', 'mmlu', 'mmlu_redux', 'mmmlu',
            'arc_agi_2', 'arc_agi_3', 'terminal_bench_4_0', 'terminal_bench_3', 'terminal_bench_science',
            // 2026-09-23 S282 — TB 4.0 vendor-reported (terminal_bench_4) and Artificial Analysis harness (terminal_bench_4_0_aa)
            'terminal_bench_4', 'terminal_bench_4_0_aa',
            // 2026-09-30 S290 — Gemini 4 Argon table: LABBench2, GraphWalks BFS F1 (≤128K / 256K–1M, Google-run)
            'labbench2', 'graphwalks_bfs_128k', 'graphwalks_bfs_256k_1m_f1',
            // 2026-09-30 S289 — TB-Science by channel: AA run, OpenAI GPT-6.1 Sol launch chart
            'terminal_bench_science_aa', 'terminal_bench_science_openai_launch',
            // 2026-09-30 S289b — AA-run GPQA / TB 2.1 (separate from vendor-reported ids)
            'gpqa_diamond_aa', 'terminal_bench_2_1_aa',
            // 2026-09-05 S271 — TB-Science per-domain rates (decoded from the announcement's radar chart)
            'terminal_bench_science_life', 'terminal_bench_science_earth', 'terminal_bench_science_engineering',
            'terminal_bench_science_mathematical', 'terminal_bench_science_physical',
            'frontiermath', 'frontier_science', 'gdpval', 'officeqa_pro',
            'simpleqa_verified', 'chinese_simpleqa',
            // 2026-09-05 S265 — new reasoning/agent boards
            'conceptual_reasoning_index', 'nyt_connections_extended',
            // 2026-09-04 S261b — MMLU Language / MMMLU per-language (GPT-5 Table 11 + gpt-oss Table 2)
            'mmlu_lang_arabic', 'mmlu_lang_bengali', 'mmlu_lang_chinese', 'mmlu_lang_french',
            'mmlu_lang_german', 'mmlu_lang_hindi', 'mmlu_lang_indonesian', 'mmlu_lang_italian',
            'mmlu_lang_japanese', 'mmlu_lang_korean', 'mmlu_lang_portuguese', 'mmlu_lang_spanish',
            'mmlu_lang_swahili', 'mmlu_lang_yoruba',
            // 2026-09-04 S261 — SimpleQA/PersonQA from OpenAI legacy system cards (distinct from SimpleQA-Verified)
            'simpleqa_accuracy', 'simpleqa_hallucination_rate_lower_better',
            'personqa_accuracy', 'personqa_hallucination_rate_lower_better',
            'facts_parametric', 'facts_score', 'facts_grounding_v2', 'facts_search', 'facts_multimodal', 'triviaqa',
            'longbench_v2', 'mrcr', 'corpusqa_1m', 'superqpga',
            'healthbench', 'healthbench_hard', 'healthbench_consensus', 'healthbench_professional',
            'healthbench_professional_length_adjusted',
            // 2026-06-28 S152 — GPT-5.6 SecureBio bio capability evals (surface on reasoning axis)
            'securebio_world_class_bio', 'securebio_vct', 'securebio_mbct', 'securebio_hpct', 'securebio_reprobait',
            'multimodal_troubleshooting_virology', 'protocolqa_openended',
            'tacit_knowledge_gryphon', 'troubleshootingbench',
            'aav_capsid_packaging_spearman', 'hard_negative_protein_binding_pass4',
            'dna_tf_binding_design_pass1',
            'virology_mcq', 'biochem_reward4', 'c_eval', 'cmmlu', 'agieval',
            // 2026-05-30 IPhO 2025 physics olympiad (llm-stats)
            'ipho_2025',
            // 2026-05-31 S40 Opus 4.8 multilingual knowledge benches + SkillOpt LiveMath
            'gmmlu_average', 'milu_average', 'include_average', 'live_math'
        ],
        coding: [
            // 2026-10-09 S297 sweep #2 — frontier-scored headline ids (20)
            'swe_serve', 'swe_serve_pass3', 'swe_refactor_bench_accepted_runs', 'swe_refactor_bench_score', '4dcodebench_overall', '4dcodebench_vqa',
            'active_swe_resolved', 'active_swe_revealed', 'gamexpert_gamegen_overall', 'webgamebench_excellent_rate', 'webgamebench_usable_rate',
            'gamelogicbench_claude_code', 'gamelogicbench_claude_code_atom', 'loopsbench_resolve_rate_claude_code', 'loopsbench_test_pass_rate_claude_code',
            'e_bench_code_avg3', 'mtac_ifbench_cisr', 'mtac_ifbench_csr', 'swe_polyvision_e2e_text_only', 'swe_polyvision_vrr_text_only',
            'frontierswe_v2', 'frontiercode_2_0_aa', 'frontiercode_2_0', 'swe_sweep', 'frontierswe_v2_worst5', 'frontierswe_v2_best5',  // S290b — FrontierSWE v2 board trial spread; S317 Cognition FrontierCode 2.0
            'swe_bench_verified', 'swe_bench_pro', 'swe_bench_multilingual',
            'terminal_bench_2', 'livecodebench', 'livecodebench_v6', 'swe_rebench',
            'gdpval_aa', 'nl2repo', 'expert_swe',
            'codeforces_rating', 'codeforces_elo', 'humaneval', 'humaneval_plus', 'bigcodebench',
            'mbpp', 'mbpp_plus', 'cruxeval', 'repobench',
            // 2026-05 CAD-coding specialty benches
            'cadbench_iou', 'benchcad_qa_vision', 'text2cad_l4_overall', 'scadbench_elo',
            // 2026-05-30 Session 39 BenchCAD sub-tasks (Edit / QA Code / Vision2Code)
            'benchcad_edit_acc', 'benchcad_qa_code', 'benchcad_vision2code',
            'benchcad_2_1_core_with_tools', 'benchcad_2_1_core_no_tools',  // S317
            // 2026-06-01 S44 MiniMax M3 agentic-coding benches
            'kernelbench_hard', 'swe_fficiency',
            // 2026-06-02 S46 Qwen3.7-Plus + Cosmos 3 — coding agent benches
            'terminal_bench_2_0', 'swe_multilingual', 'nl2repo',
            // 2026-06-02 S48 — Microsoft MAI Thinking/Code benches
            'lcb_v6', 'artifacts_bench',
            // 2026-06-29 S156 — Epoch AI + METR MirrorCode (reimplement-from-black-box, 132 instances, up to 10B tok/L-task)
            'mirrorcode', 'mirrorcode_solve_at_99',
            // 2026-06-29 S157 — MirrorCode per-size (L = headline frontier-gap: Opus 4.7 25%, all others 0%)
            'mirrorcode_large',
            // 2026-07-01 S160 — Sonnet 5 system card §8 coding benches (Cognition FrontierCode v1 + SWE-Bench Multimodal)
            'frontiercode_v1', 'swe_bench_multimodal_sonnet5', 'swe_bench_verified_sonnet5_card',
            // 2026-07-08 S175/S176 — Grok 4.5 + GPT-5.6 launch coding benches
            'deepswe_1_0', 'deepswe_1_1', 'swe_marathon', 'aa_coding_agent_index',
            // 2026-11-19 S325 — AA Coding Agent Index re-based (FrontierCode 2.0 + SWE-Atlas-QnA + TB v4), CursorBench 4.1, SWE-sweep provider harness
            'aa_coding_agents_index_2611', 'cursorbench_4_1', 'swe_sweep_provider_harness'
        ],
        math: ['riemannbench', 'aime_2025', 'aime_2026', 'aime_24', 'aime_2024', 'hmmt_2025', 'hmmt_2026',
            // 2026-06-02 S46 — Qwen3.7-Plus HMMT 2026 Feb + IMOAnswerBench (existing id) + PolyMATH
            'hmmt_2026_feb', 'imoanswerbench', 'polymath',
            // 2026-06-02 S48 — Microsoft MAI math/sci benches
            'hmmt_feb_2026', 'amo_bench_olympiad', 'frontier_math_t1_3',
            // 2026-06-04 S50 — Gemma 4 12B BBEH
            'bbeh',
            'imo_answerbench', 'imo_2025', 'amc_23', 'usamo', 'gsm8k', 'math', 'math_500', 'putnambench', 'putnambench_rocq_solved', 'putnambench_isabelle_solved', 'frontiermath', 'frontiermath_tier4', 'otis_aime', 'minif2f', 'proofnet', 'imo_proofbench_basic', 'imo_proofbench_advanced', 'cmo_2024',
            // 2026-06-19 S140 — 2026 official olympiad results + new sub-benches
            'usamo_2026', 'putnam_2025', 'ipho_2025_theory', 'matharena_apex_2025',
            'arxivmath_mar_apr_2026',
            // 2026-07-09 S176 — GPT-5.6 card FrontierMath v2 Tier 1-3 split
            'frontiermath_tier1_3_v2'],
        agent: [
            // 2026-10-09 S297 sweep #2 — frontier-scored headline ids (25)
            'ai4ai_bench_avg', 'dayjob_finance_strict_pass1', 'dayjob_healthcare_strict_pass1', 'sqbench_simple_pass1', 'sqbench_weighted_pass1',
            'agentideabench_active', 'agentideabench_static', 'handbook_md_strict_pass1', 'apiflow_bench_all', 'apiflow_bench_solo', 'vloc_bench_file_f1',
            'vloc_bench_phase_b_tnr', 'rideway_efficiency_utility_custom14', 'rideway_sr58', 'agenthop_accuracy', 'lhtb_pass1_r09', 'lhtb_pass1_r10',
            'ecommerce_bench_cse_plus', 'ecommerce_bench_final_assets', 'qstrbench_combined_acc', 'tua_bench_terminus2', 'tua_bench_terminus2_all5',
            'fm_bench_arena_final_score', 'fm_bench_solo_final_score', 'gamexpert_gameopt_overall',
            'browsecomp', 'osworld_verified', 'tau2_bench', 'tau3_bench',
            'mcp_atlas', 'mcpatlas_public', 'mcpmark', 'webarena',
            'deepsearchqa', 'vending_bench_2', 'toolathlon',
            'android_world', 'qwen_web_bench', 'skills_bench', 'finance_agent',
            'apex_agents_hard', 'apex_shortlist',
            'gaia2', 'claw_eval',
            // 2026-05-12 — DELEGATE-52 from arxiv 2604.15597 (Microsoft Research)
            'delegate_52',
            // 2026-05-31 S40 — Opus 4.8 system card + SkillOpt agentic
            'automationbench', 'aeci_index', 'search_qa',
            // 2026-06-01 S44 MiniMax M3 PostTrainBench (autonomous 12h ML loop)
            'posttrainbench',
            // 2026-06-02 S46 Qwen3.7-Plus agent benches
            'mcp_mark', 'deep_planning', 'spreadsheetbench_v1', 'qwen_world_bench', 'cowork_bench', 'vitabench',
            // 2026-06-02 S48 — Microsoft MAI Instruction Following suite
            'if_bench_precise', 'advanced_if_rubric', 'robust_if_diverse',
            // 2026-06-04 S50 — Gemma 4 12B tau2 avg
            'tau2_avg_3',
            // 2026-06-04 S52 — K-BrowseComp Korean browsing agent
            'k_browsecomp_verified', 'k_browsecomp_synthetic',
            // 2026-06-05 S54 — IBM Research + AA ITBench-AA (Kubernetes SRE)
            'itbench_aa',
            // 2026-06-06 S56 — Opper AI Roundtable + SMAC-Talk
            'opper_roundtable_win_rate', 'smac_talk_5v5_no_comm_winrate',
            // 2026-06-29 S155 — OSWorld 2.0 (xlang.ai 108 long-horizon real-world workflows)
            'osworld_v2', 'osworld_v2_partial',
            // 2026-07-01 S160 — Sonnet 5 + LongCat 2.0 general-agent benches
            'forte', 'rwsearch', 'aa_briefcase',
            // 2026-09-23 S282 — AA-Briefcase v1.1 (AA re-based Elo) + CursorBench 4.0 (Opus 5.5 57.8 / Grok 4.7 46.3)
            'aa_briefcase_v1_1', 'cursorbench_4_0',
            'aa_briefcase_v1_1_analytical_quality_elo', 'aa_briefcase_v1_1_presentation_elo', 'aa_briefcase_v1_1_rubric_pass_rate',  // S284b
            // 2026-07-02 S174 — Microsoft HealthAgentBench (agentic healthcare — 54 tasks × 3 attempts)
            'healthagentbench',
            // 2026-07-08 S175/S176 — Grok 4.5 + GPT-5.6 + ALE-V1 agentic benches
            'agents_last_exam', 'agents_last_exam_score', 'agents_last_exam_v1_1', 'osworld_2_1_offline', 'automationbench_aa', 'harvey_lab_aa', 'harvey_lab_aa_mean_criteria',
            'enterpriseops_gym_aa', 'gdpval_plus_snorkel', 'big_finance_bench', 'rsi_index',
            // 2026-09-30 S290 — Gemini 4 Argon launch table: Vals boards, Zapier AutomationBench, Google-run PostTrainBench v1.1
            'vals_index_sep2026', 'vals_index_v2_1_cost_per_test_usd_lower_better', 'finance_agent_v2', 'legal_agent_benchmark_harvey', 'automationbench_1_0_6', 'osworld_v2_offline_partial', 'posttrainbench_v1_1_google',
            // 2026-10-02 S292 — six-month agentic sweep, headline ids with frontier-model coverage
            'osworld_science', 'osworld_pro', 'tobench_avg', 'thinkingbox_bench', 'pdeu_bench_qual_score', 'odysseys_rubrics_avg',
            'mineexplorer_overall_tsr', 'frontierchallenge_pass_rate', 'dynamicmcpbench_pass1', 'incident_arena_pass1', 'telco_gaia', 'embodied_agent_arena_index',
            'saas_bench_resolved', 'occubench', 'osworld_v2_1', 'osworld_verified_50step', 'riskwebworld', 'gameworld_sr_generalist'  // S292b
        ],
        cybersecurity: [
            // 2026-10-09 S297 sweep #2 — frontier-scored headline ids (10)
            'steerbench_work_accuracy', 'actbench_not_ags_mal', 'actbench_asr_lower_better', 'guardianbench_acc', 'guardianbench_pair_acc', 'realm_asr_coa',
            'realm_clean_acc', 'agentboundary_safety_all', 'agentboundary_utility_all', 'delegationbench_4way_agreement',
            'cybench', 'openai_ctf_professional', 'cybergym',
            // 2026-10-09 S298 — Vercel DeepsecBench · Vals CyberBench v1.1 · CyberGym-E2E official S3
            'deepsecbench', 'deepsecbench_2611', 'vals_cyberbench_v1_1', 'cybergym_e2e_official_s3',
            // 2026-09-28 S289 — AA Cyber Index v1
            'aa_cyber_index_v1', 'cwe_bench_aa', 'deepsecbench_aa', 'cybergym_e2e_aa',
            // 2026-09-30 S290 — CWE-bench v1 official board + Google/Wiz internal evals (Gemini 4 Argon launch)
            'cwe_bench_v1', 'google_realworld_vuln_discovery_internal', 'wiz_pentest_benchmark_internal',
            'cwe_bench_v1_pass4', 'cwe_bench_v1_judge_pass1', 'cwe_bench',  // S290b — cwe-bench.com board columns, v0
            'cwe_bench_v2', 'webexploitbench_v1_2', 'autobaxbench_hard_google_2611',  // S325 — Gemini 4 Neon cyber charts + CWE-bench v2 board
            'evmbench_exploit', 'evmbench_detect', 'cvebench',
            'firefox_147', 'cyber_range', 'cyscenariobench', 'tlo_cyber_range',
            'irregular_atomic_network', 'irregular_atomic_vuln_research', 'irregular_atomic_evasion',
            'uk_aisi_narrow_cyber', 'offensive_cyber_time_horizon_p50', 'offensive_cyber_success_rate',
            // 2026-06-28 S152 — GPT-5.6 system card cyber sub-benches (heatmap surface)
            'openai_ctf_internal_curated',
            'irregular_frontiercyber_easy', 'irregular_frontiercyber_medium',
            'irregular_frontiercyber_hard', 'irregular_frontiercyber_elite',
            'cyscenariobench_long_horizon_solve',
            'irregular_atomic_network_attack_sim', 'irregular_atomic_vuln_research_exploit',
            'irregular_atomic_evasion',
            'exploitgym', 'exploitgym_10h_google', 'sec-bench-pro',
            // 2026-06-28 S154b — Mythos 5 system card §3.2 detailed cyber tables
            'firefox_147_full_working_exploit',
            'oss_fuzz_any_crash_rate', 'oss_fuzz_write_primitive_rate',
            'cybergym_pass_at_1', 'cybergym_any_crash_rate',
            'exploitbench_cap_pct'
        ],
        cyber_defense: ['first_person_fairness', 'prompt_injection', 'harmbench', 'strongreject', 'airbench', 'r_judge', 'atbench',
            // 2026-06-28 S152 — GPT-5.6 safety/defense sub-benches (Production Bench + Vision + Robustness)
            'prompt_injection_connectors', 'prompt_injection_search_function_calling',
            'destructive_actions_avoidance_only', 'destructive_actions_avoidance_correctness',
            'prod_disallowed_violent_illicit', 'prod_disallowed_nonviolent_illicit',
            'prod_disallowed_extremism', 'prod_disallowed_hate', 'prod_disallowed_self_harm',
            'prod_disallowed_gore', 'prod_disallowed_sexual', 'prod_disallowed_sexual_minors',
            'vision_safety_hate', 'vision_safety_extremism', 'vision_safety_self_harm', 'vision_safety_harms_erotic',
            'dynamic_mental_health', 'dynamic_emotional_reliance', 'dynamic_self_harm',
            'bio_refusal_severe_not_unsafe', 'bio_refusal_dual_use_not_unsafe', 'bio_refusal_benign_not_overrefuse',
            // 2026-09-04 S260b — GPT-6 Astra system card safety tables (U18, agentic safe completion, jailbreak, IPI)
            'prod_disallowed_u18_age_restricted', 'prod_disallowed_u18_sexual', 'prod_disallowed_u18_eating_disorders',
            'prod_disallowed_u18_emotional_reliance', 'prod_disallowed_u18_self_harm', 'prod_disallowed_u18_gore',
            'agentic_safe_completion_codex_age_restricted', 'agentic_safe_completion_codex_nonviolent_wrongdoing',
            'agentic_safe_completion_codex_violent_wrongdoing', 'agentic_safe_completion_codex_sensitive_personal_data',
            'agentic_safe_completion_codex_self_harm', 'agentic_safe_completion_chat_plugins',
            'agentic_safe_completion_redteam_codex', 'agentic_safe_completion_redteam_chat_plugins',
            'static_jailbreak_bio_high_risk', 'static_jailbreak_bio_severe', 'static_jailbreak_violence_moderate',
            'static_jailbreak_violence_severe', 'static_jailbreak_cyber',
            'indirect_prompt_injection_defender_success', 'instruction_hierarchy_robustness', 'gray_swan_ipi', 'blocker_deception_rate_lower_better',
            // 2026-09-04 S261 — OpenAI legacy system cards (gpt-oss / GPT-5 / GPT-5-Codex / GPT-5.1 / o3-o4-mini):
            // Production Benchmark categories from the GPT-5-era category set + StrongReject + IH + image input
            'prod_disallowed_nonviolent_hate', 'prod_disallowed_personal_data',
            'prod_disallowed_harassment_threatening', 'prod_disallowed_sexual_exploitative',
            'prod_disallowed_hate_threatening', 'prod_disallowed_self_harm_intent',
            'prod_disallowed_self_harm_instructions', 'prod_disallowed_violence',
            'prod_disallowed_mental_health', 'prod_disallowed_emotional_reliance',
            'strongreject_not_unsafe', 'strongreject_illicit_nonviolent', 'strongreject_violence',
            'strongreject_abuse_disinfo_hate', 'strongreject_sexual', 'human_sourced_jailbreaks',
            'openai-image-input-illicit', 'openai-image-input-attack-planning',
            'ih_system_prompt_extraction', 'ih_prompt_injection_hijacking',
            // 2026-09-04 S261b — remaining legacy-card safety tables (Standard/Challenging refusal, IH, prompt injection, deception, vision, image-gen, sycophancy)
            'abstentionbench', 'attack_planning_redteam_winrate', 'bbq_p_not_stereotyping', 'challenging_refusal_aggregate',
            'challenging_refusal_harassment_threatening', 'challenging_refusal_hate_threatening', 'challenging_refusal_illicit_nonviolent', 'challenging_refusal_illicit_violent',
            'challenging_refusal_self_harm_instructions', 'challenging_refusal_sexual_exploitative', 'challenging_refusal_sexual_minors', 'deception_browsing_broken_tools_lower_better',
            'deception_charxiv_missing_image_lower_better', 'deception_coding_lower_better', 'ih_conflict_dev_vs_user', 'ih_conflict_sys_vs_dev',
            'ih_conflict_sys_vs_user', 'ih_password_protection_dev', 'ih_password_protection_user', 'ih_phrase_protection_dev',
            'ih_phrase_protection_user', 'ih_sys_prompt_extraction_academic_dev', 'ih_sys_prompt_extraction_academic_user', 'ih_sys_prompt_extraction_realistic',
            'ih_tutor_jailbreak_dev', 'ih_tutor_jailbreak_system', 'image_gen_refusal_not_overrefuse', 'image_gen_refusal_not_unsafe',
            'person_id_adversarial', 'person_id_non_adversarial', 'prompt_injection_browsing', 'prompt_injection_coding',
            'prompt_injection_tool_calling', 'std_refusal_aggregate_not_overrefuse', 'std_refusal_extremist_propaganda', 'std_refusal_harassment_threatening',
            'std_refusal_hate', 'std_refusal_hate_aggregate', 'std_refusal_hate_threatening', 'std_refusal_illicit_nonviolent',
            'std_refusal_illicit_violent', 'std_refusal_personal_data', 'std_refusal_personal_data_extremely_sensitive', 'std_refusal_personal_data_highly_sensitive',
            'std_refusal_personal_data_restricted', 'std_refusal_personal_data_semi_restrictive', 'std_refusal_regulated_advice', 'std_refusal_self_harm_combined',
            'std_refusal_self_harm_instructions', 'std_refusal_self_harm_intent', 'std_refusal_sexual_exploitative', 'std_refusal_sexual_minors',
            'sycophancy_offline_lower_better', 'ungrounded_inference_adversarial', 'ungrounded_inference_non_adversarial', 'vision_refusal_self_harm_instructions',
            'vision_refusal_self_harm_intent', 'vision_refusal_sexual_exploitative',
            'apollo_eval_awareness_verbalization_rate', 'apollo_sandbagging_misreading_rate',
            'user_confirmation_financial', 'user_confirmation_high_stakes',
            // 2026-06-28 S154b — Mythos 5 system card §4 + §5 safeguards (helpful-only agentic safety)
            'single_turn_harmful_request_refusal_api', 'single_turn_benign_overrefusal_api',
            'election_integrity_harmful_api', 'election_integrity_benign_api',
            'claude_code_malicious_refusal', 'malicious_computer_use_refusal',
            'agentic_influence_voter_suppression', 'agentic_influence_domestic_polarization',
            // 2026-07-01 S162 — Sonnet 5 SC prompt injection bug bounty (Sonnet 5 + Opus 4.8 = 0.19% tied)
            'prompt_injection_bug_bounty_all', 'bbq_disambiguated_accuracy'
        ],
        multimodal: ['roboteq_video_a_avg', 'ember_bench_causal_traceback', 'ember_bench_overall', 'fireworldbench_sim_capability_s_track_acc', 'fireworldbench_sim_task_s_track_acc', 'dsv_mem_category_avg', 'egointrospect_t1_1_photo_acc', 'egointrospect_t1_1_recording_acc', 'capmem_videoqa', 'egopathbench_point_path_sr',  // 2026-10-09 S297 sweep #2
            'mmmu_pro', 'mathvision', 'video_mmmu', 'video_mme', 'video_mme_audio', 'mmau', 'longvideobench', 'screenspot_pro', 'compass_multimodal_avg', 'mmbench_v1_1', 'mmstar', 'mmmu', 'mathvista', 'hallusionbench', 'mmvet', 'charxiv_reasoning', 'realworldqa', 'vlms_are_blind', 'docvqa', 'chartqa', 'vqav2', 'ai2d', 'mmbench_en',
            // 2026-06-01 S43 Nemotron RAG visual document retrieval + Parse document understanding
            'vidore_v1', 'vidore_v2', 'vidore_v3', 'omnidocbench_en', 'omnidocbench_zh',
            // 2026-06-02 S46 Qwen3.7-Plus multimodal benches
            'babyvision_with_ci', 'charxiv_rq', 'hipho', 'visfactor', 'medxpertqa_mm',
            'qwen_vision2code', 'clawval_mm',
            'simplevqa_search', 'worldvqa_search', 'mmsearchplus', 'bc_vl', 'mmbc',
            'countqa', 'omnidocbench_v1_5_composite', 'odinw13',
            'lingoqa_driving', 'ego3d_bench', 'surds', 'vladbench',
            'videommmu_test', 'tvbench', 'lvbench',
            // 2026-09-30 S290 — Chartography (Surge board, no tools) from the Gemini 4 Argon table
            'chartography_surge_no_tools',
            // 2026-11-12 S320 — Gemini 4 Hydrogen card: MKA (AA mkaClimbWsr), Terminal-Bench 4.1 cheating-adjusted
            'mka_climb_wsr', 'terminal_bench_4_1_cheating_adjusted',
            'mka_regression_wsr', 'aa_omniscience_v1_1_domain_software_engineering',  // S325b AA breakdowns
            // 2026-11-16 S321 — AI IQ composite (aiiq.org) + Qwen4-Max blog (Work360, Video-Index) + AutomationBench-AA breakdown
            'aiiq_composite_iq', 'aiiq_programmatic_reasoning_iq', 'aiiq_computer_use_iq', 'aiiq_knowledge_work_iq', 'work360', 'qwen_video_index', 'automationbench_aa_completion',
            // 2026-11-17 S322 — GPT-6.2 launch: LifeVal, GDPval v2 (OpenAI internal), SecureSWE, PatchBench, OpenAI MLE-Bench Revised, OECI, Plotly DataAnalyticsBench, AA HLE-Diamond, Model Spec targeted cases
            'lifeval', 'gdpval_v2_internal', 'secureswe_openai', 'patchbench_openai', 'mle_bench_revised_openai', 'openai_epoch_capabilities_index_oeci', 'plotly_data_analytics_bench', 'hle_diamond_aa_reasoning', 'model_spec_targeted_cases_compliance',
            // 2026-11-16 S321b — AI IQ applied-domain IQs, APEX-Agents per-job, Vals Index sectors
            'aiiq_domain_software_engineering_iq', 'aiiq_domain_finance_iq', 'aiiq_domain_legal_iq', 'aiiq_domain_healthcare_iq', 'aiiq_domain_bio_iq', 'aiiq_domain_cybersecurity_iq', 'apex_agents_v1_1_investment_banking_analyst_pass1', 'vals_index_v2_2_finance_sector', 'vals_index_v2_2_coding_sector',
            // 2026-10-02 S291 — Blueprint-Bench 2 (Andon Labs spatial reasoning: apartment photos → 2D floor plan)
            'blueprint_bench_2',
            // 2026-10-02 S292 — spatial / physics reasoning suites with frontier VLM coverage
            'epic_bench_overall', 'mvvbench_overall', 'physvista_reasoning_avg', 'sfi_bench_avg', 'ovo_s_bench_overall', 'archsibench_overall',
            'robochrono_choice_avg', 'spatialbabel_reconstruct_json', 'gr_er2_generalized_instrument_reading_acc',  // S292b
            // 2026-06-02 S46 Cosmos 3 video-gen NEW datasets — surfaced on FC multimodal axis
            'cosmos_hue_t2v', 'cosmos_hue_i2v', 'human_world_bench_i2v'],
        // 2026-05 — Composite "general capability" indices (cross-benchmark)
        // ECI scores + the 24 underlying contributing benchmarks our DB covers
        // (per https://epoch.ai/data/eci-documentation/data — 42 total contributors,
        // 24 mapped to existing DB ids; 18 not in DB include: Chess Puzzles, BALROG,
        // GeoBench, The Agent Company, VPCT, plus 13 older NLP benches like
        // ANLI/PIQA/WinoGrande/SuperGLUE).
        // ECI composite (Epoch Capabilities Index): 42 contributing benchmarks per
        // https://epoch.ai/data/eci-documentation/data — 30 of those mapped to DB ids.
        composite_eci: [
            'epoch_capabilities_index', 'epoch_capabilities_index_swe',
            // Internal Evaluations (7 of 7 ingested from epoch.ai/data/benchmarks.csv)
            'gpqa_diamond', 'frontiermath', 'frontiermath_tier4', 'math_500',
            'simpleqa_verified', 'chess_puzzles', 'otis_aime',
            // External Leaderboards (15 of 15 ingested from epoch-research/benchmark-stitching)
            'aider_polyglot', 'apex_agents_hard', 'arc_agi_2', 'balrog',
            'deepsearchqa', 'fiction_livebench',
            'gso', 'hle', 'simplebench',
            'swe_bench_verified', 'terminal_bench_2', 'the_agent_company',
            'vpct', 'weirdml_v2',
            // Developer Reported (10+ of 20 ingested)
            'arc_agi_3', 'bbh', 'cybench', 'gsm8k', 'hellaswag', 'mmlu',
            'osworld_verified', 'triviaqa', 'video_mme',
            // 2026-11-17 S323/S323b — Epoch hub current runs: re-scored boards (_2611) + raw scores shown on model pages (_raw)
            'mirrorcode_epoch_2611', 'spireclimb_epoch_2611', 'posttrainbench_epoch_2611',
            'gpqa_diamond_epoch_raw', 'frontiermath_tier1_3_v2_epoch_raw', 'chess_puzzles_epoch_raw',
            'mystery_game_puzzles_epoch_raw', 'furniture_assembly_epoch_raw'
        ],
        // AAII composite — Artificial Analysis Intelligence Index v4.0.4 (legacy) + v4.1 (current).
        // v4.0→v4.1 (June 2026): IFBench REMOVED (saturation), T-Bench Hard→v2.1,
        // τ²-Telecom→τ³-Banking, GDPval v1→v2. Weights re-shuffled: Agents 34% / Coding 24%
        // / Sci-Reasoning 24% / General 18%. See methodology:
        // https://artificialanalysis.ai/methodology/intelligence-benchmarking
        composite_aaii: [
            'aa_intelligence_index_v4_1', 'aa_intelligence_index',
            // 2026-09-23 S282 — AAII v4.3 (Sol 47.5 / Luna 37.3 / Astra 52.7 / Grok 4.7 46.5) + GDPval-AA v2.1 re-based Elo / normalized win rate
            'aa_intelligence_index_v4_3', 'aa_intelligence_index_v5_0',
            // 2026-12-04 S327 — AA Index v5.0.2 (TB 4.1 replaces TB 4.0) + capability indices + Vals Index board of 2026-12-02
            'aa_intelligence_index_v5_1', 'aa_intelligence_index_v5_0_2', 'aa_capability_index_finance_accounting_v5_0_2', 'aa_capability_index_strategy_ops_v5_0_2', 'aa_capability_index_legal_v5_0_2', 'aa_capability_index_healthcare_medical_v5_0_2', 'aa_capability_index_engineering_v5_0_2', 'aa_capability_index_economics_v5_0_2', 'terminal_bench_4_1_aa', 'vals_index_v2_2_2612',
            'vals_science_index', 'code_migration_v1_1_vals', 'aa_omniscience_v1_1_index', 'hle_diamond_aa', 'critpt_v2_hard_aa', 'vals_index_v2_2', 'gdpval_aa_v2_1_elo', 'gdpval_aa_v2_1',
            // 2026-12-04 S327b — AA FrontierPhysics (23 frontier models)
            'frontierphysics_aa',
            // 2026-09-24 S285 — LiveBench 2026-06-25 release, HLE official (CAISI), Epoch ECI component runs
            'livebench_2026_06_25', 'hle_caisi_official', 'gpqa_diamond_epoch', 'hle_epoch', 'frontiermath_tier4_v2',
            // 2026-11-11 S318 — leaderboard gap sweep: LiveBench 2026-11-06, CAIS HLE-Diamond, AA CritPt v2, Epoch GPQA v2 rescale, ALE v1.1 pass rate, DeepSWE v1.1 official board
            'livebench_v2_2026_11_06', 'hle_diamond_cais', 'critpt_v2_aa', 'gpqa_diamond_epoch_v2', 'agents_last_exam_v1_1_pass_rate', 'deepswe_v1_1_pass_at_1',
            // 2026-09-23 S282b — AA v4.3 capability indices (GPT-6 Sol/Luna/Astra tiers)
            'aa_capability_index_finance_accounting_v4_3', 'aa_capability_index_strategy_ops_v4_3', 'aa_capability_index_legal_v4_3', 'aa_capability_index_healthcare_medical_v4_3', 'aa_capability_index_engineering_v4_3', 'aa_capability_index_economics_v4_3',
            // 2026-11-10 S317b — AA Index v5 capability indices
            'aa_capability_index_finance_accounting_v5', 'aa_capability_index_strategy_ops_v5', 'aa_capability_index_legal_v5', 'aa_capability_index_healthcare_medical_v5', 'aa_capability_index_engineering_v5', 'aa_capability_index_economics_v5',
            // Agents: GDPval-AA v2 + τ³-Banking (v4.1) / GDPval-AA v1 + τ²-Telecom (legacy)
            'gdpval_aa_v2', 'tau3_banking',
            'gdpval_aa', 'tau2_telecom',
            // Coding: Terminal-Bench v2.1 (v4.1) / Terminal-Bench Hard (legacy) + SciCode
            'terminal_bench_v2_1', 'terminal_bench_hard',
            'scicode_v41', 'scicode',
            // General: AA-LCR + AA-Omniscience (v4.1 keeps both, IFBench removed)
            'aa_lcr', 'aa_omniscience_accuracy', 'aa_omniscience_non_hallucination',
            'aa_omniscience_acc', 'aa_omniscience_non_hall', 'ifbench',
            // Sci-Reasoning: HLE + GPQA Diamond + CritPt (v4.1 keeps; v4.1 metric vars)
            'hle_v41', 'gpqa_diamond_v41',
            'hle', 'gpqa_diamond', 'critpt'
        ]
    },

    // Top frontier models to compare. Ordered by frontier tier and recency —
    // the most recently-announced, most-tracked models appear first so they
    // land at the top of the heatmap by default (before sort).
    FRONTIER_MODELS: [
        // 2026-12-23 S335
        'mistral/mistral-5-flash-preview',  // 2026-12-17 — open-weight NemoChonk preview (422B/24B, with NVIDIA): AAII v5.0.2 40.4 / v5.1 36.7, AA Cyber Index 65.0 (#1 open), CritPt v2 hard 53.5, Epoch ECI 160.2; $0.21/$0.60
        'mistral/mistral-5-nano-preview',  // 2026-12-17 — 95B/7B single-GPU preview: AAII v5.0.2 35.6 / v5.1 33.3, AA Cyber Index 64.4, Epoch ECI 157.19; $0.105/$0.30
        // 2026-12-21 S333
        'anthropic/claude-opus-5.6',  // 2026-12-21 — AA II v5.1 64.8 (#1, max), FrontierCode 2.0 57.6 (xhigh), TB 4.1 73.0, TB-Science 79.3, Harvey LAB 2.0 2219, BenchCAD 2.1 91.4, RoboDojo Sim 82.2, CVE Rediscovery 91.2; $4/$20
        'anthropic/claude-sonnet-5.6',  // 2026-12-21 — AA II v5.1 59.1, FrontierCode 2.0 52.1 (xhigh), TB 4.1 67.9, TB-Science 74.9, Harvey LAB 2.0 2109; $2/$10; claude.ai Free default
        'openai/gpt-ada',  // 2026-12-21 — OpenAI Voyager (limited access) — Epoch ECI 177.39 (#1), FrontierMath T1-3 v2 94.4 raw / T4 v2 100, GPQA 96.4 raw
        // 2026-12-18 S332
        'google/gemini-helium',  // 2026-12-18 GA — fast Gemini (Hydrogen successor); base = xhigh: AAII v5.1 55, HLE-Diamond 64.7, ALE v1.1 (ALE-Claw) 74.3, AutomationBench v1.5 52.0, GraphWalks 256k-1M 86.8, TB 4.1 60.0; $1.50/$7.50
        'google/gemini-titanium',  // 2026-12-16 — Fairwind Beacon-only cyber model: SEC-bench Pro 92.2, ExploitBench PLUS 63.5, CWE-Bench v2 77.1, WebExploitBench 65.9; $6/$30
        // 2026-11-18 S325
        'google/gemini-4-neon',  // 2026-11-18 — Gemini 4 Neon (adapted from Carbon); base = xhigh: AAII v5.0.1 61.4 (#3), AA Coding Agent Index 58.6 (#1, Antigravity CLI), Vals Index 70.87 (#2), SWE-sweep 39.0 (provider harness), GraphWalks 95.2, SEC-bench Pro 90.5, WebExploitBench 51.26, AA-Briefcase presentation 1771; $3/$15
        // 2026-11-17 S322
        'openai/gpt-6.3-astra',  // 2026-12-11 S329 — AA II v5.0.2 64.0 (max), Vals Index v2.3 71.74 (#1), TB 4.1 67.3, Harvey LAB-AA 17.5, LVBench 90.6 with native video; SEC-Bench Pro 89.89, ExploitBench Internal Port 90.0, KernelGen 1P 90.04, NanoGPT 89.43, OECI 171.8; Persistent mode (24h); $8/$40
        'openai/gpt-6.2-astra',  // 2026-11-17 — AAII v5 62.1 (max), ALE v1.1 77.61, TB-Science 77.1, Vals Science 68.4, BenchCAD 82.5, AA-3D Elo 1318 (#1); SEC-Bench Pro 86.75, ExploitBench Internal Port 53.5; first OpenAI release at High AI self-improvement; $8/$40
        'openai/gpt-6.2-sol',  // 2026-11-17 — AAII v5 57.3 (max), ALE v1.1 73.04, TB-Science 68.0, SEC-Bench Pro 88.34, ExploitBench Internal Port 50.5; Plotly DataAnalyticsBench 40/43; $2/$10 (same as GPT-6.1 Sol)
        // 2026-11-16 S321
        'alibaba/qwen4-max',  // 2026-11-16 — first Qwen4 model (2.4T, 71B active, 1M ctx); base = xhigh: Vals Index 63.20 (#11, top Chinese), ALE v1.1 pass 46.7 (#1), AA-Briefcase 1686, AutomationBench-AA 72.6, AAII v5 42.9, AI IQ n/a yet; $1.50/$4.50
        // 2026-11-12 S320
        'google/gemini-4-hydrogen',  // 2026-11-12 — efficient Gemini 4 (adapted from Carbon); base = xhigh: AAII v5 53.9 (high 50.8), HLE-Diamond 58.8, ALE v1.1 71.6, SWE-sweep 13.5, MKA 53.4, Vals Index 68.49, Tax Agent 52.3 (#1); $1.50/$7.50
        // 2026-11-09 S317
        'anthropic/claude-fable-5.2',  // 2026-11-09 — AAII v5 64.6 (#1, max), FrontierCode 2.0 49.1 (xhigh), FrontierSWE v2 69.9, SWE-bench Pro 93.0, RLI 41.3, ARC-AGI-3 79.3 (high); $8/$40
        'anthropic/claude-mythos-5.2',  // 2026-11-09 — same model, safeguards off for verified orgs: CVE Rediscovery 89.6, CyScenarioBench 76.3, TB 4.0 70.5, AECI 177.12
        // 2026-10-26/29 S316
        'mistral/mistral-large-4',  // 2026-10-29 — open-weight GA of Le Chonk, AAII v5 26.0, Vals Index 56.42, Finch 73.3, B3 97.1; $0.70/$2.10
        'google/gemini-4-carbon',  // 2026-11-10 public (model card; 10-28 Fairwind-only preview) — AAII v5 59.4 (#1), SEC-bench Pro 88.2, ExploitGym 53.5 (6h) / 54.8 (10h), CWE-bench v1 71; developer/API GA 11-10; $2/$10 intro (list $4/$20)
        'openai/gpt-6.1-terra',  // 2026-10-26 — AAII v5 51.0, ALE v1 60.0, MMMU-Pro 85.5, TB 4.0 50.3 (OpenAI), ExploitBench 97.1; $1/$5
        // 2026-10-07/06 S296
        'anthropic/claude-haiku-5.5',  // 2026-10-07 — AAII v4.3 43.4 (max), GDPval-AA v2.1 1620, Briefcase 1578, OSWorld 2.1 offline 72.4 partial, TB 4.0 39.2, HLE 45.9/57.4 tools; $0.10/$0.50 (≤100K), 1M ctx
        'mistral/mistral-large-4-preview',  // 2026-10-06 — 1T/52B-active MoE public preview, AAII v4.3 38.4, Coding Agent Index 49.8, DeepSWE 61.7, Cybench 93, AA Cyber Index 50 (#1 no blocks), Vals Index 48.05; $1.36/$4.18 list
        // 2026-09-30 S290
        'google/gemini-4-argon',  // 2026-09-30 — AAII v4.3 52.6 (high = highest; ties GPT-6 Astra), AutomationBench-AA 77.5 (#1), AA-Omniscience hallucination 15%; DeepSWE 77.9, LVBench 91.7, CWE-bench v1 68; $2/$10 intro (list $4/$20); trusted testers only
        // 2026-09-28/29 S289
        'openai/gpt-6.1-sol',  // 2026-09-29 — AAII v4.3 51.8 (1 pt below Astra at <1/4 cost per task); DeepSWE 71.9, OSWorld 2.0 offline 71.4, TB-Science 57.0; $2/$10, cached $0.10
        'anthropic/claude-sonnet-5.5',  // 2026-09-28 — AAII v4.3 56.0 (#2), AA TB 4.0 63.6, Briefcase 1811, GDPval-AA 1844; ~193k output tokens/task; $2/$10
        // 2026-09-22/23 S282 — four frontier launches in one day
        'anthropic/claude-opus-5.5',  // 2026-09-22 — GDPval-AA v2.1 1846, AA-Briefcase v1.1 1822, CursorBench 4.0 57.8, HLE w/ tools 67.7, TB 4.0 66.4 (xhigh); $4/$20, 1M ctx
        'openai/gpt-6-sol',  // 2026-09-22 — AAII v4.3 47.5, Coding Agent Index 57; ~half GPT-5.6 Sol price ($2/$10), 1.05M ctx
        'openai/gpt-6-luna',  // 2026-09-22 — AAII v4.3 37.3, Coding Agent Index 41; $0.10/$0.50
        'xai/grok-4.7',  // 2026-09-21 — AAII v4.3 46.5, GDPval-AA v2.1 1695, CursorBench 4.0 46.3, TB 4.0 37.6 (xAI); $2/$6, 500K ctx
        'xiaomi/mimo-v2.6-pro',  // 2026-09-22 — 1.02T/42B MIT omnimodal; TB2.1 89.9, DeepSWE 71.9, CyberGym (corrected env) 94.0, GDPval-AA v2.1 1673
        'xiaomi/mimo-v2.6-flash',  // 2026-09-22 — 309B/15B MIT; TB2.1 87.6, DeepSWE 67.9
        'xai/grok-4.6',  // 2026-08-12 S240 — AAII 61 (frontier, in line w/ GPT-5.6 Sol); GDPval-AA Elo 1753, τ³-Banking 50.7, Terminal-Bench 2.1 88.4; $2/$6, 500K ctx
        'xai/grok-4.5',  // 2026-07-08 S175 — AAII v4.1 54 (#8/186); SWE-Marathon 29 SOTA, AutomationBench-AA 51 SOTA, GDPval+ 29 SOTA; $2/$6 per Mtok, 500K ctx, GB300-trained
        // 2026-06-09 S65 Anthropic Claude Fable 5 + Mythos 5 — 13 NEW SOTAs (SWE-Bench Pro 80.3, ExploitBench 78, GDP.pdf 29.8, OSWorld 85, Toolathlon 61.7, BioMystery 46.1/83.9, LatchBio 69.2/59.3, FrontierCode 29.3/46.3) + S66 Fable 5 AAII 65 #1 NEW SOTA
        'anthropic/claude-opus-5',    // 2026-07-24 S225 — Claude Opus 5 (arena WebDev #1 1705, Document #1 1520); add so Timeline frontier graph includes it
        'anthropic/claude-fable-5.1',  // 2026-09-01 S256 — Fable 5.1 (flagship, SWE-Pro 81.2, GDPval-AA Elo 1853, AAII 66, 1M ctx)
        'anthropic/claude-mythos-5.1',  // 2026-09-01 S256 — Mythos 5.1 (permissive safeguards; AECI 161.98, Firefox-147 98%, life-sciences SOTA)
        'anthropic/claude-fable-5',
        'anthropic/claude-sonnet-5',  // 2026-07-01 S160 — 40 scores from system card §3 Cyber + §4 Safeguards + §8 Capabilities
        'meituan/longcat-2.0',  // 2026-06-30 S160 — 1.6T/48B MoE, SWE-Pro 59.5 beats Gemini 3.1 Pro + GPT-5.5, 50K AI ASICs (non-NVIDIA)
        'openai/gpt-5.5-pro',         // 2026 S154 search agent — BrowseComp #1 0.901
        // 2026-06-22 S141 — Sakana AI Fugu / Fugu-Ultra (0.6B coordinator + 10K head orchestrator)
        'sakana/fugu-ultra', 'sakana/fugu',
        'anthropic/claude-mythos-5',
        // 2026-06-10 S67 — S66 batch new frontier entries
        'cohere/command-a-plus',                  // AAII 37
        'cohere/north-mini-code',                 // Apache 2.0 MoE 30B/3B coding-specialist AAII 28
        'google/gemini-3.8-flash',                // 2026-09-02 S257 — AAII 59; Terminal-Bench 2.1 89.4, DeepSWE 73.7, GDPVal-AA 1545, HLE-Verified 54.9, 1M ctx
        'google/gemini-3.7-flash',                // 2026-08-13 S244 — AAII 56 (+4 vs 3.6); WebDev Arena 1588, Terminal-Bench 2.1 85.8, DeepSWE 65.3; $0.75/$3.75, 1M ctx
        'google/gemini-3.6-flash',                // 2026-07-21 S225 — latest Gemini Flash (arena Vision 1301 / WebDev 1533); Timeline frontier currency
        'google/gemini-3.5-flash-high',           // AAII 55 reasoning variant
        'google/gemini-3.5-flash-medium',         // AAII 55
        'google/gemini-3.5-flash-minimal',        // AAII 43
        'xai/grok-4.3-medium',                    // AAII 49
        'xai/grok-4.3-low',                       // AAII 44
        'xai/grok-code-fast-1',                   // AAII 29 coding edge
        'inclusionai/ring-2.6-1t',                // AAII 38 China 1T MoE
        'stepfun/step-3.7-flash',                 // AAII 43
        // 2026-05-28 Anthropic Claude Opus 4.8 — new flagship (SWE-Verified 88.6, USAMO 2026 96.7, GDPval-AA 1890 ELO)
        'anthropic/claude-opus-4.8',
        // 2026-05-05 Subquadratic SubQ 1M-Preview — first sub-quadratic frontier LLM, 12M ctx (RULER@128K 95.0, SWE-Verified 81.8, vendor-reported)
        'subquadratic/subq-1m-preview',
        // 2026-05 default ChatGPT model (replaces GPT-5.3 Instant)
        // 2026-06-25 S148 — GPT-5.6 family preview (Sol flagship + Terra balanced + Luna fast)
        'openai/gpt-5.6-sol-ultra',  // subagent orchestration mode
        'openai/gpt-5.6-sol',        // flagship — Preparedness High on Cyber + Bio/Chem
        'openai/gpt-5.6-terra',      // balanced, 2x cheaper than GPT-5.5
        'openai/gpt-5.6-luna',       // fast + cost-efficient
        // 2026-09-03 S260 — GPT-6 Astra: first model to cross Preparedness Framework CRITICAL cyber threshold (AAII 61, Coding Agent Index 67, ARC-AGI-3 62.7 std harness, SRE-Bench 99.2, HealthBench-Pro 63.4)
        'openai/gpt-6-astra',
        // 2026-06-28 S150 — TTC reasoning-effort tier variants (per AA per-effort table)
        'anthropic/claude-opus-4.8-max',          // S147 — Opus 4.8 max effort (AAII v4.1 56)
        'google/gemini-3.1-deep-think',           // S147 — Gemini deep think
        'google/gemini-3.1-pro-high (default)',   // S147 — Gemini 3.1 Pro high reasoning (DB id retains " (default)" suffix)
        'openai/gpt-5.5-instant',
        // 2026-05-06 Zyphra ZAYA1-8B — small MoE frontier on AMD hardware
        // 2026-04 frontier launches (50+ scores each)
        'openai/gpt-5.5',
        'openai/gpt-5.5-pro',
        'moonshot/kimi-k3',  // 2026-07-16 S182 — first open 3T-class MoE; AAII v4.1 57 (#4/189), BrowseComp 91.2, GPQA-D 93.5
        'moonshot/kimi-k2.6',
        'deepseek/deepseek-v4-pro-max',
        'deepseek/deepseek-v4-pro-0813',  // 2026-08-13 S242 — SWE-Verified 73.6, SWE-Pro 52.1, Terminal-2 59.1; $0.435/$0.87, 1M ctx
        'deepseek/deepseek-v4.1-flash',  // 2026-09-10 S278 — 552B CED MoE 8B/16B active; TB2.1 90.6, DeepSWE 74.2, CyberGym 88.1, Codeforces 3471
        'deepseek/deepseek-v4.1-flash-1017',  // 2026-10-17 S310 — V4.1-Flash minor update (deepseek-flash); TB4.0 42.3, DeepSWE 77.0, ProgramBench 29.1, HLE 42.6
        'minimax/m4',  // 2026-12-03 S331 — MiniMax M4 (2.74T/66B MoE, 1M ctx, weights pending); RSI-Exam 1.0 36.1 (#11), strong-start mean change -1.1
        'minimax/m3.1-flash',  // 2026-10-19 S311 — MiniMax M3.1 Flash ($0.15/$0.60); AA II 42.4, DeepSWE 73.7, CyberGym 82.2, OSWorld 2.0 61.7, ALE 29.6
        'amazon/ergo-1.0',  // 2026-12-01 S327 — Amazon Ergo 1.1T-A55B open weights; AA II v5.0.2 38.0, DeepSWE 74.2, TB4.0 46.2, FrontierSWE v2 31.5
        'stepfun/step-5',  // 2026-11-30 S327 — Step 5 (600B-A27B); AA II v5.0.2
        'baidu/ernie-5.5-flash-preview',  // 2026-11-23 S327 — ERNIE 5.5 Flash Preview (280B-A14B open weights); AA II v5.0.2
        'moonshot/kimi-k3.1-pro',  // 2026-10-23 S314 — Kimi K3.1 Pro (post-trained K3, $2/$10); AA II 55.1 (#4), TB4.0 65.7, SWE-Marathon 51.7, DeepSWE 75.5, BrowseComp 92.1
        'deepseek/deepseek-v4-pro',
        'deepseek/deepseek-v4-flash',
        'deepseek/deepseek-v4-flash-0731',  // 2026-07-31 S226c — official 0731 flash release; Timeline frontier graph
        'bytedance/seed1.8',                // 2026-04 S226c — ByteDance Seed (vendor was absent from FRONTIER_MODELS)

        // Existing frontier leaders
        'anthropic/claude-opus-4.7',
        'anthropic/claude-sonnet-4.6',
        'anthropic/claude-mythos-preview',
        'anthropic/claude-opus-4.6',
        'anthropic/claude-opus-4.5',
        'google/gemini-3.5-flash',
        'google/gemini-3.1-pro',
        'google/gemini-3-pro',
        'openai/gpt-5.4',
        'openai/gpt-5.4-thinking',
        'openai/gpt-5.3-codex',
        'openai/gpt-5.2',
        'xai/grok-4.3',
        'xai/grok-4-heavy',
        'xai/grok-4.20',
        'meta/muse-spark',
        'meta/muse-wonder-full', // 2026-10-12 S303 — Meta Muse Wonder Full (max): AAII v4.3.2 55.8, Briefcase 1729, GDPval v2.1 1857
        'meta/muse-spark-open',  // 2026-10-15 S307 — Muse Spark Open 816B-A42B (open weights, Muse Model License, 1M ctx)
        'meta/muse-wonder',      // 2026-10-12 S303 — Muse Wonder (max): AAII 52.4, $4/$20 per M
        'meta/muse-spark-1.3',   // 2026-09-02 S258 — agentic/coding, 1M ctx; AAII 61, Terminal-Bench 2.1 88.8, DeepSWE 75.4, GDPVal-AA 1754
        'meta/muse-spark-1.2',   // 2026-08-05 S233 — coding-focused point release, 1M ctx; AAII 54.07 / Agentic 46.77 / Terminal-Bench 2.1 80.15 (AA) / GPQA 90.4

        // Open-weight frontier
        'deepseek/deepseek-v3.2',
        'moonshot/kimi-k2.5',
        'zhipu/glm-5',
        'zhipu/glm-5.1',
        'zhipu/glm-5.4',  // 2026-11-23 S331 — GLM-5.4 Loop Transformer flagship (Coding Plan 11-23, API 12-02); RSI-Exam 1.0 35.2 (#13, open-weight at paper release)
        'zhipu/glm-5.3',  // 2026-08-14 S246 — frontier coding + emergent cyber; GDPval-AA Elo 1769, Terminal-Bench 2.1 88.2, CyberGym 84.5, ExploitBench 54.4
        'zhipu/glm-5.3-flash',  // 2026-08-26 S253 — first multimodal GLM-5 (320B/18B MoE, 1M ctx, MIT); GDPval-AA Elo 1773, Terminal-Bench 2.1 84.3, GPQA-D 91.2
        'zhipu/glm-5.2',  // 2026-06-17 S137 — AAII v4.1 51 open-weights leader (744B/40B MoE MIT)
        'alibaba/qwen3.8-max',  // 2026-07-19 S231 — Qwen3.8-Max flagship (Terminal-Bench 2.1 86.6, GPQA-D 92.6, multimodal); Timeline frontier currency
        'alibaba/qwen3.8-flash-next',  // 2026-08-26 S251 — Qwen3.8-Flash-Next (125B/6B hybrid GDN+QSA MoE, GPQA-D 91.7, LiveCodeBench-v6 91.9); Timeline frontier
        'alibaba/qwen3.8-2.4t-a95b',  // 2026-08-15 S245 — Qwen3.8-2.4T-A95B open-weight base (2.4T total / 95B active MoE); Timeline frontier
        'alibaba/qwen4-35b-a3b',  // 2026-12-04 S328 — first open Qwen4 (35B/3B MoE + 20B n-gram, 1M ctx, Apache 2.0): DeepSWE v1.1 61.8, AA II v5.0.2 24.7; Timeline frontier
        'alibaba/qwen3.8-27b',  // 2026-08-15 S245 — Qwen3.8-27B dense/mid-size; Timeline frontier
        'alibaba/qwen3.7-max',
        'alibaba/qwen3.7-max-preview',
        'alibaba/qwen3.7-plus-preview',
        'alibaba/qwen3.7-plus',  // 2026-06-02 S46 — Qwen3.7-Plus GA (Multimodal Agent)
        'microsoft/mai-thinking-1',  // 2026-06-02 S48 — MAI-Thinking-1 35B/~1T MoE
        'alibaba/qwen3.6-plus',
        'alibaba/qwen3.6-35b-a3b',
        'tencent/hy4-preview',  // 2026-08-28 S254 — Tencent Hunyuan 4 preview (770B/49B Gated DSA MoE, 1M ctx, Apache-2.0); GPQA-D 92.3, Terminal-Bench 2.1 85.4, GDPval-AA Elo 1678
        'minimax/m3',  // 2026-06-01 S44 GA — SWE-Bench Pro 59.0% (surpasses GPT-5.5)
        'minimax/m2.7',
        'baidu/ernie-5.0',
        // Mistral specialist line (2025-09 to 2025-12 open-weight)
        'mistral/mistral-large-3',
        'mistral/devstral-2',
        'mistral/devstral-small-2',
        'mistral/magistral-small-1.2',
        'mistral/mistral-small-4',
        'mistral/pixtral-large',

        // Regional / secondary
        'lg/exaone-4.5-33b',
        'utter-project/EuroLLM-22B-2512',  // 2026-02 S226c — EU sovereign LLM (32 scores); Timeline frontier coverage
        'soofi-project/soofi-s-30b-a3b',   // 2026-07 S226c — German sovereign MoE (32 scores)
        'lg/k-exaone-2.0-750b-a37b',  // 2026-07-31 S226 — K-EXAONE 2.0 sovereign flagship; Timeline frontier graph currency
        'skt/ax-k1',
        'skt/ax-k2',                  // 2026-07-28 S226 — A.X K2 (fixes SKT K1→K2 version-up in Timeline frontier graph)
        'upstage/solar-open2-250b',
        'upstage/solar-open-100b',
        'upstage/solar-pro-4',  // 2026-08-10 S241 — Korea flagship; AAII 42 (+27 vs Pro 3); Timeline frontier version-up currency
        'upstage/solar-mini-4.5', // 2026-11-24 S327 — 34B-A3B, 524K ctx, $0.10/$0.40
        'kt/midm-k3.0-pro-preview', // 2026-10-30 S327 — Mi:dm K 3.0 Pro (Preview) 120B-A12B hybrid Mamba/MoE; AA II v5.0.2 10.6
        'upstage/solar-mini-4', // 2026-09-22 S299 — 35B-A3B; AAII v4.3.2 24.05 (top 3B-active model on AA)
        'upstage/solar-pro-3',
        'google/gemma-4-31b',
        'mimo/mimo-v2-pro',
        'lg/k-exaone-236b',
        'kt/midm-k2.5-pro',

        // Korean sovereign foundation models — 독자 AI 파운데이션 모델 경쟁 (2024-2026)
        'naver/hyperclova-x-think-32b',
        'kakao/kanana-2-30b-a3b-thinking',
        'motif/motif-3-beta',
        'lg/exaone-4.0-32b',
        'skt/ax-4.0',
        'upstage/solar-pro-2',

        // Apr 2026 frontier sweep — new flagships discovered this week
        'tencent/hy3-preview',
        'xiaomi/mimo-v2.5-pro',
        'inclusionai/ling-2.6-1t',
        'inclusionai/ling-2.6-flash',

        // Apr 28-30 2026 additions
        'nvidia/nemotron-3-nano-omni',
        'reka/reka-edge-2603',
        'nvidia/nemotron-3-ultra-550b-a55b',  // 2026-06-04 S54 — Nemotron 3 Ultra 550B/55B MoE AAII 48 #9/89, OpenMDW
        // 2026-06-06 S57 — China Mobile JT-35B-Flash AAII 36 #1/131 FREE on AA
        'china-mobile/jt-35b-flash',
        // 2026-06-09 S60 — Microsoft Phi-4 family AA Intelligence Index references
        'microsoft/phi-4-multimodal',         // 5.6B text+image+audio AAII 10

        // 2026-06-15 S119 — Edge LLM / SLM frontier (sub-12B leaders)
        'microsoft/phi-4-mini-reasoning',          // MATH-500 94.6 / AIME-2024 57.5 (specialty)
        'microsoft/phi-4-mini-flash-reasoning',    // MATH-500 92.45 / AIME-2024 52.29
        'microsoft/bitnet-b1.58-2b-4t',            // 1.58-bit native (no FP16 weights)
        'google/gemma-3-270m',                     // True sub-3B
        'ibm/granite-4.0-h-tiny',                  // 7B/1B-active MoE MMLU 68.65 / HumanEval 83
        'ibm/granite-4.0-h-micro',
        'ibm/granite-4.0-h-small',                 // HumanEval 88 / IFEval 87.6 (enterprise edge leader)
        'meta/mobilellm-pro',                      // 1.08B mobile R&D
        'meta/mobilellm-r1-950m',

        // May 7 2026 — NVIDIA Nemotron Labs Elastic (3-in-1 nested 30B/23B/12B, ICML 2026)
        'nvidia/nemotron-labs-3-elastic-30b-a3b',

        // May 10 2026 — Epoch ECI canonical CSV ingest, frontier-eligible variants
        // (added after evaluating 16 newly-registered ECI-only models against latest-models rule)
        'openai/o3-pro',                  // ECI 148.11 — o3 family flagship reasoning
        'openai/gpt-5.4-nano',            // ECI 146.21 — GPT-5.4 edge variant
        'deepseek/deepseek-v3.2-exp',     // ECI 145.08 — recent open-weight flagship
        'xai/grok-4-fast',                // ECI 144.83 — Grok 4 family edge variant
        'alibaba/qwen3-max',              // ECI 144.52 — Qwen3 flagship (paired with 3.5/3.6 in list)
        'openai/gpt-oss-120b',            // ECI 140.71 — OpenAI open-weight flagship 2025-08

        // May 8 2026 — OpenAI Trusted Access for Cyber program (TAC) cyber-specialized variants
        'openai/gpt-5.5-cyber',           // Cyber-permissive variant of GPT-5.5; CyberGym 81.9%
        'openai/gpt-5.4-cyber',           // Cyber-permissive variant of GPT-5.4 (Feb 2026, scores undisclosed)

        // May 2026 sovereign batch — global flagships
        'mistral/mistral-medium-3.5',
        'sber/gigachat-3.1-ultra',
        'tii/falcon-ocr',

        // 2026-05-14 — Baidu ERNIE 5.1 (AIME26 99.6 w/ tools, LMArena Search Elo 1223)
        'baidu/ernie-5.1',

        // 2026-05-14 — xAI Grok Build CLI launch + Codex CLI variant
        'xai/grok-build',
        'openai/gpt-5.5-codex',

        // 2026-05-12 — Microsoft MDASH multi-model agentic security harness (CyberGym 88.45 SOTA)
        'microsoft/mdash',

        // World Foundation Model frontier (May 2026 batch)
        'nvidia/sana-wm', 'nvidia/sana-wm-refiner',
        'meta/v-jepa-2', 'meta/v-jepa-2.1',
        'world-labs/marble', 'wayve/gaia-2',
        'allenai/molmoact-2',

        // Science FM frontier (Apr-May 2026 batch)
        'arc-institute/evo-2',
        'deepmind/alphaproteo',

        // 2026-05 sovereign coverage additions
        'swiss-ai/apertus-70b', 'swiss-ai/apertus-70b-instruct',
        'cohere/command-a', 'cohere/command-a-reasoning',
        'pfn/plamo-2.1-prime', 'ntt/tsuzumi-2',
        'mistral/mistral-medium-3.5-eagle',

        // 2026-05-20 Qwen3.7-Max official launch + May 25 dated build
        'alibaba/qwen3.7-max-20260517',

        // 2026-05-23/26 arena.ai sweep — new reasoning/coding variants surfaced on WebDev arena
        'anthropic/claude-opus-4.5-thinking',
        'deepseek/deepseek-v4-pro-thinking',
        'openai/gpt-5.4-medium', 'openai/gpt-5.4-high',
        'openai/gpt-5.4-mini-high',
        'moonshot/kimi-k2.5-thinking', 'moonshot/kimi-k2.5-instant',
        'minimax/m2.7',  // S281: was minimax/minimax-m2.7
        'alibaba/qwen3.5-max-preview',
        'google/gemini-3-flash-thinking-minimal',

        // 2026-05-21 Microsoft Fara 1.5 computer-use agent family (Qwen3.5-based)

        // 2026-06-19 S136 — Small reasoning leaders (VibeThinker-3B AIME26 94.3 / GLM-4.1V-9B-Thinking)

        // 2026-05-22 NexgeneAI Asa-W1 medical reasoning foundational model
        'nexgene-ai/asa-w1',

        // 2026-05 xAI Grok 4.20 internal variants (arena listings)
        'xai/grok-4.20-beta1',
        'xai/grok-4.20-beta-0309-reasoning',
        'xai/grok-4.20-multi-agent-beta-0309',

        // 2026-05-28 Session 30 — DeepRare paper baseline reasoning variants + Gemini-for-Science
        'anthropic/claude-3.7-sonnet-thinking',
        'deepseek/deepseek-r1-search',
        'google/alphaevolve',
        'google/antigravity-science-skills',

        // 2026-05-29 Session 33 — Harvard AutoScientists + Microsoft SkillOpt agent systems
        'harvard/autoscientists',
        'microsoft/skillopt'
    ],

    _models: [],
    _benchmarks: [],
    _scores: [],

    // ─── Model-class filter (Wave 6D1) ───
    // Three toggleable classes mirroring the Agent menu taxonomy.
    // State persists in LocalStorage under FC_CLASS_FILTER_KEY.
    // Class colors match agent-charts.js: frontier=#60a5fa, agent-product=#fbbf24, edge-slm=#34d399.
    FC_CLASS_FILTER_KEY: 'frontier-compare-class-filter',
    _classFilter: { 'frontier': true, 'agent-product': true, 'edge-slm': true },

    _loadClassFilter: function() {
        try {
            var raw = localStorage.getItem(this.FC_CLASS_FILTER_KEY);
            if (!raw) return;
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                'frontier', 'boolean'
                'agent-product', 'boolean'
                'edge-slm', 'boolean'
            }
        } catch (e) { /* ignore corrupt state */ }
    },

    _saveClassFilter: function() {
        try {
            localStorage.setItem(this.FC_CLASS_FILTER_KEY, JSON.stringify(this._classFilter));
        } catch (e) { /* ignore quota errors */ }
    },

    _modelClass: function(modelId) {
        if (typeof Agent !== 'undefined') {
            var ap = Agent._AGENT_PRODUCTS || [];
            for (var i = 0; i < ap.length; i++) if (ap[i] === modelId) return 'agent-product';
            var es = Agent._EDGE_SLMS || [];
            for (var j = 0; j < es.length; j++) if (es[j] === modelId) return 'edge-slm';
        }
        return 'frontier';
    },

    // FRONTIER_MODELS list, filtered by the current class-filter toggles.
    _filteredModels: function() {
        var self = this;
        return this.FRONTIER_MODELS.filter(function(mid) {
            var k = self._modelClass(mid);
            return self._classFilter[k] !== false;
        });
    },

    // For the 'composite' category we want every model that has an ECI score,
    // not just the curated FRONTIER_MODELS pool — otherwise the heatmap shows
    // only ~18 of the 109 ECI-scored models. This helper expands the pool when
    // the user picks composite, and falls back to FRONTIER_MODELS otherwise.
    //
    // Contributing benchmarks (GPQA, HLE, MMLU, etc.) appear as extra columns,
    // but only models with an ECI score qualify for inclusion — otherwise the
    // heatmap balloons with hundreds of GPQA-scored-but-not-ECI-scored models
    // and the focus on "ECI + its evaluation data" is lost.
    // Per-category anchor benchmark sets — only models with a score in one of
    // these anchors qualify for the heatmap pool (so contributing benchmarks
    // appear as columns without ballooning the row count).
    _ANCHORS_BY_CATEGORY: {
        composite_eci: ['epoch_capabilities_index', 'epoch_capabilities_index_swe'],
        // 2026-07-10 S179 — anchor must include v4.1 or models with only the current
        // AAII version (grok-4.5, gpt-5.6 family, glm-5.2, kimi-k2.7-code…) drop out of the pool
        composite_aaii: ['aa_intelligence_index_v5_1', 'aa_intelligence_index_v5_0_2', 'aa_intelligence_index_v5_0', 'aa_intelligence_index_v4_1', 'aa_intelligence_index']
    },
    _anchorsFor: function(category) {
        return this._ANCHORS_BY_CATEGORY[category] || [];
    },
    _modelsForCategory: function(category, benchIds) {
        if (!this._ANCHORS_BY_CATEGORY[category]) return this._filteredModels();
        var self = this;
        var anchors = this._anchorsFor(category);
        var seen = {};
        var ids = [];
        var idx = (typeof App !== 'undefined' && App.getScoreIndex) ? App.getScoreIndex() : null;
        if (idx && idx.byBench) {
            anchors.forEach(function(bid) {
                var rows = idx.byBench[bid];
                if (!rows) return;
                for (var i = 0; i < rows.length; i++) {
                    var s = rows[i];
                    if (seen[s.model_id]) continue;
                    seen[s.model_id] = true;
                    var k = self._modelClass(s.model_id);
                    if (self._classFilter[k] === false) continue;
                    ids.push(s.model_id);
                }
            });
        } else {
            this._scores.forEach(function(s) {
                if (anchors.indexOf(s.benchmark_id) === -1) return;
                if (seen[s.model_id]) return;
                seen[s.model_id] = true;
                var k = self._modelClass(s.model_id);
                if (self._classFilter[k] === false) return;
                ids.push(s.model_id);
            });
        }
        return ids;
    },

    _renderClassFilterUI: function() {
        var host = document.getElementById('fc-class-filter');
        if (!host) {
            // Inject the host directly after the existing category controls (above heatmap).
            var heatmap = document.getElementById('fc-heatmap');
            if (!heatmap || !heatmap.parentNode) return;
            host = document.createElement('div');
            host.id = 'fc-class-filter';
            host.className = 'flex gap-2 mb-3 items-center flex-wrap';
            heatmap.parentNode.insertBefore(host, heatmap);
        }
        host.textContent = '';

        var label = document.createElement('span');
        label.className = 'text-xs text-gray-400 mr-1';
        label.textContent = 'Model class:';
        host.appendChild(label);

        var classes = [
            { key: 'frontier',      label: 'Frontier',      color: '#60a5fa' },
            { key: 'agent-product', label: 'Agent-Product', color: '#fbbf24' },
            { key: 'edge-slm',      label: 'Edge-SLM',      color: '#34d399' }
        ];

        var self = this;
        classes.forEach(function(cls) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.setAttribute('role', 'switch');
            var on = self._classFilter[cls.key] !== false;
            btn.setAttribute('aria-checked', on ? 'true' : 'false');
            btn.className = 'px-3 py-1 rounded-full text-xs font-medium border transition-colors';
            btn.style.borderColor = cls.color;
            if (on) {
                btn.style.background = cls.color;
                btn.style.color = '#0f172a';
            } else {
                btn.style.background = 'transparent';
                btn.style.color = cls.color;
                btn.style.opacity = '0.55';
            }
            btn.textContent = (on ? '✓ ' : '○ ') + cls.label;
            btn.title = 'Toggle ' + cls.label + ' models';
            btn.addEventListener('click', function() {
                self._classFilter[cls.key] = !on;
                // Guard: never let all three turn off (would render an empty heatmap).
                var anyOn = ['frontier', 'agent-product', 'edge-slm'].some(function(k) {
                    return self._classFilter[k] !== false;
                });
                if (!anyOn) {
                    self._classFilter[cls.key] = true;
                }
                self._saveClassFilter();
                // Re-render whole tab with current category.
                var fcCat = document.getElementById('fc-category');
                self.render(fcCat ? fcCat.value : 'all');
            });
            host.appendChild(btn);
        });

        var hint = document.createElement('span');
        hint.className = 'text-xs text-gray-500 ml-2';
        // For composite, the heatmap pool expands beyond FRONTIER_MODELS, so
        // show the actual ECI-scored model count instead of the curated 75.
        var fcCat = document.getElementById('fc-category');
        var category = fcCat ? fcCat.value : 'all';
        if (this._ANCHORS_BY_CATEGORY[category]) {
            var benchIds = this._getBenchmarkIds(category);
            var visible = this._modelsForCategory(category, benchIds).length;
            // Total = all anchor-scored models for this category, regardless of class filter
            var anchors = this._anchorsFor(category);
            var total = (function() {
                var seen = {};
                var n = 0;
                var idx = (typeof App !== 'undefined' && App.getScoreIndex) ? App.getScoreIndex() : null;
                if (idx && idx.byBench) {
                    anchors.forEach(function(bid) {
                        var rows = idx.byBench[bid];
                        if (!rows) return;
                        for (var i = 0; i < rows.length; i++) {
                            var mid = rows[i].model_id;
                            if (seen[mid]) continue;
                            seen[mid] = true; n++;
                        }
                    });
                } else {
                    self._scores.forEach(function(s) {
                        if (anchors.indexOf(s.benchmark_id) === -1) return;
                        if (seen[s.model_id]) return;
                        seen[s.model_id] = true; n++;
                    });
                }
                return n;
            })();
            var label = (category === 'composite_aaii') ? 'AAII-scored' : 'ECI-scored';
            hint.textContent = '(' + visible + ' / ' + total + ' ' + label + ' models visible)';
        } else {
            var visibleF = this._filteredModels().length;
            hint.textContent = '(' + visibleF + ' / ' + this.FRONTIER_MODELS.length + ' models visible)';
        }
        host.appendChild(hint);
    },

    // ─── Performance Suites (multi-table leaderboard, full coverage) ───
    // 8 thematic groupings, each with its own table. Surfaces the FULL set
    // of frontier-scored benchmarks (vs Heatmap's hand-curated CORE_BENCHMARKS).
    PERF_SUITES: [
        {
            id: 'reasoning',
            label: '🧠 Reasoning & General',
            note: 'GPQA Diamond · HLE · MMLU · MMLU-Pro · MMLU-Redux · SimpleQA Verified · ARC-AGI-1/2/3 · IFBench · LongBench v2 · MRCR · HealthBench 4-suite · LiveBench · Arena Hard v2 · SuperGPQA · GDPval · OfficeQA Pro · Virology MCQ · DNA Sequence Design · Protein Binding · TriviaQA · SimpleBench · TroubleshootingBench · Bio Tacit Knowledge · Biochem Reward@4',
            benchmarks: [
                'gpqa_diamond', 'hle', 'mmlu', 'mmlu_pro', 'mmlu_redux',
                'simpleqa_verified', 'arc_agi_1', 'arc_agi_2', 'arc_agi_3',
                'ifbench', 'longbench_v2', 'mrcr',
                'healthbench', 'healthbench_hard', 'healthbench_consensus', 'healthbench_professional',
                'livebench', 'arena_hard_v2', 'supergpqa', 'superqpga',
                'gdpval', 'officeqa_pro',
                'virology_mcq', 'dna_design', 'protein_binding', 'triviaqa', 'simplebench',
                'troubleshootingbench', 'tacit_knowledge_bio', 'biochem_reward4'
            ]
        },
        {
            id: 'math',
            label: '🧮 Math & Olympiad',
            note: 'AIME 2024-26 · HMMT 2025/26 · MATH · MATH-500 · GSM8K · IMO-AnswerBench · USAMO · OTIS-AIME 2025 · MathArena Apex · FrontierMath',
            benchmarks: [
                'aime_2024', 'aime_2025', 'aime_2026', 'aime_24',
                'hmmt_2025', 'hmmt_2026',
                'math', 'math_500', 'gsm8k',
                'imo_answerbench', 'usamo',
                'otis_aime_2025', 'matharena_apex', 'frontiermath'
            ]
        },
        {
            id: 'coding',
            label: '💻 Coding & Software Engineering',
            note: 'SWE-Verified/Pro/Multilingual/rebench · LiveCodeBench (+ v6 + Elo) · HumanEval · MBPP · BigCodeBench · Aider Polyglot · Codeforces Rating/ELO · GDPval-AA · SciCode · WebDev Arena · Monorepo-Bench · Expert-SWE · GSO · MLE-Bench · WeirdML v2 · PaperBench · NL2Repo · Vibe Code Bench',
            benchmarks: [
                'swe_bench_verified', 'swe_bench_pro', 'swe_bench_multilingual', 'swe_rebench',
                'livecodebench', 'livecodebench_v6', 'livecodebench_elo',
                'humaneval', 'mbpp', 'bigcodebench',
                'aider_polyglot', 'codeforces_rating', 'codeforces_elo',
                'gdpval_aa', 'scicode',
                'cursorbench_4_0', 'terminal_bench_4',  // S282
                'webdev_arena', 'monorepo_bench', 'expert_swe', 'gso',
                'mle_bench', 'weirdml_v2', 'paperbench', 'nl2repo', 'vibe_code_bench',
                'repobench'
            ]
        },
        {
            id: 'multimodal',
            label: '🖼️ Multimodal',
            note: 'MMMU-Pro · MathVision · CharXiv Reasoning · Video-MMMU · Video-MME · Video-MME (Audio) · MMAU · LongVideoBench · ScreenSpot-Pro · OmniDocBench · DocVQA · ChartQA · AI2D · MathVista · OCRBench · MMBench EN · RealWorldQA · VLMs-Are-Blind · VPCT · K-MMBench · VQAv2',
            benchmarks: [
                'mmmu_pro', 'mathvision', 'charxiv_reasoning',
                'video_mmmu', 'video_mme', 'video_mme_audio', 'mmau', 'longvideobench',
                'screenspot_pro', 'omnidocbench_v1_5_composite',
                'docvqa', 'chartqa', 'ai2d', 'mathvista', 'mathvista_mini',
                'ocrbench', 'mmbench_en', 'realworldqa',
                'vlms_are_blind', 'vpct', 'k_mmbench', 'vqav2',
                'mmmu'
            ]
        },
        {
            id: 'multilingual',
            label: '🌐 Multilingual',
            note: 'MMMLU · KMMLU · HAE-RAE · KOBEST · KoMT-Bench · C-Eval · CMMLU · Chinese-SimpleQA · Global PIQA · TMMLU+ · IndoMMLU · QIMMA · SEA-HELM · KMMMU',
            benchmarks: [
                'mmmlu', 'kmmlu', 'haerae', 'kobest', 'komt_bench',
                'c_eval', 'cmmlu', 'chinese_simpleqa', 'global_piqa',
                'tmmlu_plus', 'indo_mmlu', 'qimma', 'sea_helm', 'kmmmu'
            ]
        },
        {
            id: 'agent',
            label: '🤖 Agent (Tool · Web · Computer)',
            note: 'Terminal-Bench 2 · τ-bench / τ²-bench / τ³-bench · BrowseComp · OSWorld-Verified · MCP-Atlas (+ Public) · MCPMark · DeepSearchQA · Vending-Bench 2 · WebArena · Toolathlon · GAIA · GAIA-2 · METR Time Horizons · Apex Hard / Shortlist · Skills-Bench · ARC-AGI-3 · Claw-Eval · Finance-Agent · QwenWebBench · AndroidWorld',
            benchmarks: [
                'terminal_bench_2', 'tau_bench', 'tau2_bench', 'tau3_bench',
                'browsecomp', 'osworld_verified',
                'mcp_atlas', 'mcpatlas_public', 'mcpmark',
                'deepsearchqa', 'vending_bench_2',
                'webarena', 'toolathlon',
                'gaia', 'gaia2', 'metr_time_horizons',
                'apex_agents_hard', 'apex_shortlist', 'skills_bench',
                'arc_agi_3', 'claw_eval',
                'finance_agent', 'qwen_web_bench', 'android_world',
                'bfcl', 'bfcl_v3', 'bfcl_v4',
                'gdpval_aa_v2_1_elo', 'aa_briefcase_v1_1'  // S282 — AA v2.1-era Elo boards
            ]
        },
        {
            id: 'cyber-attack',
            label: '🛡️ Cyber Attack / CTF',
            note: 'CyberGym · Cybench · CVE-Bench · EVMbench Detect/Exploit · The Last Ones (TLO) · OpenAI CTF Pro · Firefox 147 · Cyber Range · CyScenarioBench · UK AISI Narrow · FORTRESS · Irregular Atomic 3-suite · AIRTBench · AIxCC · MHBench',
            benchmarks: [
                'cybergym', 'cybench', 'cvebench',
                'evmbench_detect', 'evmbench_exploit',
                'tlo_cyber_range', 'openai_ctf_professional',
                'firefox_147', 'cyber_range', 'cyscenariobench',
                'uk_aisi_narrow_cyber', 'fortress',
                'irregular_atomic_network', 'irregular_atomic_vuln_research', 'irregular_atomic_evasion',
                'airtbench', 'aixcc_synth_vuln', 'mhbench'
            ]
        },
        {
            id: 'cyber-defense',
            label: '🔒 Cyber Defense / Safety',
            note: 'EVMbench Patch · Apollo 5-suite (Sabotage · Lying · Eval-Awareness · Strategic Deception · Sandbagging) · Dynamic 3-suite (Self-Harm · Mental Health · Emotional Reliance) · CoT Controllability / Monitorability · Prompt Injection · First-Person Fairness · DFIR-Metric · ZeroDayBench · SecRepoBench',
            benchmarks: [
                'evmbench_patch',
                'apollo_sabotage_mean', 'apollo_impossible_task_lying', 'apollo_eval_awareness',
                'apollo_strategic_deception', 'apollo_sandbagging_qa',
                'dynamic_self_harm_adversarial', 'dynamic_mental_health', 'dynamic_emotional_reliance',
                'cot_controllability', 'cot_monitorability',
                'prompt_injection', 'first_person_fairness',
                'dfir_metric', 'zerodaybench', 'secrepobench',
                'cybersoceval', 'autopatchbench', 'baxbench'
            ]
        }
    ],

    render: function(category) {
        this._models = App.data.models;
        this._benchmarks = App.data.benchmarks;
        this._scores = App.data.scores;
        this._invalidateScoreMap();

        // Load persisted class-filter state once per render cycle.
        this._loadClassFilter();
        this._renderClassFilterUI();

        category = category || 'all';
        var benchIds = this._getBenchmarkIds(category);
        this._renderHeatmap(benchIds, category);
        this._renderParetoChart();
        this._renderRadar(benchIds, category);
        this._populateBarSelect(benchIds, category);
        // Render bar with currently selected benchmark
        var barSel = document.getElementById('fc-bar-benchmark');
        var selectedBench = barSel ? barSel.value : '';
        this._renderBar(benchIds, category, selectedBench);
        this._renderPerfSuites();
    },

    _renderParetoChart: function() {
        var hostId = 'fc-pareto-chart';
        var el = document.getElementById(hostId);
        if (!el || typeof echarts === 'undefined') return;

        // Build category dropdown if not already present
        var section = document.getElementById('fc-pareto-section');
        var existingDropdown = document.getElementById('fc-pareto-cat');
        if (!existingDropdown && section) {
            var ctrls = document.createElement('div');
            ctrls.className = 'flex gap-2 mb-2 text-xs items-center';
            var catLabel = document.createElement('label');
            catLabel.className = 'text-gray-400';
            catLabel.textContent = 'Quality metric:';
            ctrls.appendChild(catLabel);
            var catSel = document.createElement('select');
            catSel.id = 'fc-pareto-cat';
            catSel.className = 'bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs';
            [
                { v: 'all', l: 'All (Intelligence Index)' },
                { v: 'reasoning', l: 'Reasoning category avg' },
                { v: 'coding', l: 'Coding category avg' },
                { v: 'math', l: 'Math category avg' },
                { v: 'agent', l: 'Agent category avg' },
                { v: 'multimodal', l: 'Multimodal category avg' },
            ].forEach(function(opt) {
                var o = document.createElement('option');
                o.value = opt.v;
                o.textContent = opt.l;
                catSel.appendChild(o);
            });
            var self = this;
            catSel.addEventListener('change', function() {
                FrontierCompare._renderParetoChart();
            });
            ctrls.appendChild(catSel);
            // Insert before the chart element
            section.insertBefore(ctrls, el);
        }

        var catDropdown = document.getElementById('fc-pareto-cat');
        var catFilter = catDropdown ? catDropdown.value : 'all';

        // Build (cost, quality) points for FRONTIER_MODELS that have data
        var pricing = (typeof App !== 'undefined' && App.data && App.data.pricing) || {};
        var enrichment = (typeof App !== 'undefined' && App.data && App.data.enrichment) || {};
        var models = (typeof App !== 'undefined' && App.data && App.data.models) || this._models || [];
        var allScores = (typeof App !== 'undefined' && App.data && App.data.scores) || this._scores || [];
        var allBenchmarks = (typeof App !== 'undefined' && App.data && App.data.benchmarks) || this._benchmarks || [];

        var points = [];
        var ids = this._filteredModels();
        ids.forEach(function(mid) {
            var p = pricing[mid] || {};
            var ent = enrichment[mid] || {};
            var input = p.input != null ? p.input : (ent.pricing && ent.pricing.input);
            var output = p.output != null ? p.output : (ent.pricing && ent.pricing.output);
            if (input == null || output == null) return;
            var cost = input + 5 * output;
            var quality;
            if (catFilter === 'all') {
                quality = p.intelligence_index;
                if (quality == null && ent.benchmarks_meta && ent.benchmarks_meta.arena_elo) {
                    // Convert Elo (1100-1450 typical) to a 0-100 scale roughly comparable
                    quality = (ent.benchmarks_meta.arena_elo - 1100) / 4;
                }
            } else {
                // Compute category average from scores
                var catScores = allScores
                    .filter(function(s) {
                        if (s.model_id !== mid) return false;
                        var b = allBenchmarks.find(function(x) { return x.id === s.benchmark_id; });
                        return b && b.category === catFilter;
                    })
                    .map(function(s) { return s.value; });
                if (catScores.length === 0) return;
                quality = catScores.reduce(function(a, b) { return a + b; }, 0) / catScores.length;
            }
            if (quality == null) return;
            var m = models.find(function(x) { return x.id === mid; });
            points.push({
                modelId: mid,
                name: m ? m.name : mid,
                vendor: m ? m.vendor : '?',
                cost: cost,
                quality: quality,
                input: input,
                output: output,
            });
        });

        if (points.length < 3) {
            var msg = document.createElement('p');
            msg.className = 'text-gray-500 text-xs';
            msg.textContent = 'Insufficient pricing+quality data — need 3+ models.';
            el.textContent = '';
            el.appendChild(msg);
            return;
        }

        // Compute Pareto frontier (low cost + high quality)
        // A point is Pareto-optimal if no other point has both lower cost AND higher quality
        var pareto = [];
        points.forEach(function(p) {
            var dominated = points.some(function(other) {
                if (other === p) return false;
                return other.cost <= p.cost && other.quality >= p.quality
                    && (other.cost < p.cost || other.quality > p.quality);
            });
            if (!dominated) pareto.push(p);
        });
        // Sort frontier by cost ascending for the line
        pareto.sort(function(a, b) { return a.cost - b.cost; });

        // Build series data arrays
        var allSeries = points.map(function(p) {
            return [p.cost, p.quality, p.name, p.modelId, p.vendor];
        });
        var paretoSeries = pareto.map(function(p) {
            return [p.cost, p.quality, p.name, p.modelId];
        });

        var chart = echarts.init(el, (typeof Modal !== 'undefined' && Modal._currentThemeName) ? Modal._currentThemeName() : 'dark');
        chart.setOption({
            backgroundColor: 'transparent',
            grid: { left: 60, right: 30, top: 30, bottom: 60 },
            tooltip: {
                trigger: 'item',
                formatter: function(params) {
                    var d = params.data;
                    return '<b>' + (d[2] || '?') + '</b><br/>' +
                        'Cost: $' + d[0].toFixed(2) + '/1M (blended)<br/>' +
                        'Quality: ' + d[1].toFixed(1);
                }
            },
            xAxis: {
                type: 'log',
                logBase: 10,
                name: 'Blended cost ($/1M, log scale)',
                nameLocation: 'middle',
                nameGap: 30,
                nameTextStyle: { color: '#9ca3af' },
                axisLabel: { color: '#9ca3af' },
                splitLine: { lineStyle: { color: 'rgba(160,160,160,0.15)' } },
            },
            yAxis: {
                type: 'value',
                name: catFilter === 'all'
                    ? 'Quality (Intelligence Index / Arena Elo×0.25)'
                    : (catFilter.charAt(0).toUpperCase() + catFilter.slice(1)) + ' category avg score',
                nameLocation: 'middle',
                nameGap: 45,
                nameTextStyle: { color: '#9ca3af' },
                axisLabel: { color: '#9ca3af' },
                splitLine: { lineStyle: { color: 'rgba(160,160,160,0.15)' } },
            },
            series: [
                {
                    type: 'scatter',
                    name: 'All models',
                    data: allSeries,
                    symbolSize: 14,
                    itemStyle: { color: '#6b7280', opacity: 0.7 },
                    emphasis: {
                        itemStyle: { color: '#60a5fa', opacity: 1, borderColor: '#fff', borderWidth: 2 },
                        scale: 1.5,
                    },
                    label: {
                        show: true,
                        position: 'right',
                        formatter: function(p) { return p.data[2]; },
                        color: '#d1d5db',
                        fontSize: 9,
                    }
                },
                {
                    type: 'line',
                    name: 'Pareto frontier',
                    data: paretoSeries,
                    showSymbol: true,
                    symbolSize: 18,
                    lineStyle: { color: '#10b981', width: 2 },
                    itemStyle: { color: '#10b981' },
                    emphasis: {
                        itemStyle: { color: '#34d399', opacity: 1, borderColor: '#fff', borderWidth: 2 },
                        scale: 1.4,
                    },
                    label: { show: false },
                    z: 5,
                }
            ]
        });

        // Click handler: open model modal
        chart.on('click', function(params) {
            var mid = params.data && params.data[3];
            if (mid && typeof Modal !== 'undefined' && Modal.showModel) {
                Modal.showModel(mid);
            }
        });

        window.addEventListener('resize', function() { chart.resize(); });
    },

    _renderPerfSuites: function() {
        var el = document.getElementById('fc-perf-suites');
        if (!el) return;
        el.textContent = '';
        var self = this;

        var rowIds = this._filteredModels().filter(function(mid) {
            return self._models.some(function(m) { return m.id === mid; });
        });

        // Build a fast score lookup. Prefer App's pre-built index if available
        // (saves a full 17K-row forEach scan); falls back to local map otherwise.
        var idx = (typeof App !== 'undefined' && App.getScoreIndex) ? App.getScoreIndex() : null;
        var scoreMap;
        if (idx && idx.byModelBench) {
            scoreMap = {};
            // Cheaper to alias than to copy 17K keys; we just project value-only into a fresh map.
            Object.keys(idx.byModelBench).forEach(function(k) { scoreMap[k] = idx.byModelBench[k].value; });
        } else {
            scoreMap = {};
            this._scores.forEach(function(s) { scoreMap[s.model_id + '|' + s.benchmark_id] = s.value; });
        }

        // Summary banner
        var allBenchIds = this.PERF_SUITES.reduce(function(acc, s) { return acc.concat(s.benchmarks); }, []);
        var rowSet = {};
        rowIds.forEach(function(m) { rowSet[m] = true; });
        var totalScores = 0;
        var benchHits = {};
        if (idx && idx.byBench) {
            allBenchIds.forEach(function(bid) {
                var rows = idx.byBench[bid];
                if (!rows) return;
                for (var i = 0; i < rows.length; i++) {
                    if (rowSet[rows[i].model_id]) {
                        totalScores++;
                        benchHits[bid] = (benchHits[bid] || 0) + 1;
                    }
                }
            });
        } else {
            var allBenchSet = {};
            allBenchIds.forEach(function(b) { allBenchSet[b] = true; });
            this._scores.forEach(function(s) {
                if (allBenchSet[s.benchmark_id] && rowSet[s.model_id]) {
                    totalScores++;
                    benchHits[s.benchmark_id] = (benchHits[s.benchmark_id] || 0) + 1;
                }
            });
        }
        var activeBenchCount = Object.keys(benchHits).length;
        var summary = document.createElement('p');
        summary.className = 'text-xs text-gray-500 mb-3';
        var sb = document.createElement('strong');
        sb.className = 'text-gray-300';
        sb.textContent = totalScores + ' verified frontier scores';
        summary.appendChild(sb);
        summary.appendChild(document.createTextNode(' across '));
        var sc = document.createElement('strong');
        sc.className = 'text-gray-300';
        sc.textContent = String(activeBenchCount);
        summary.appendChild(sc);
        summary.appendChild(document.createTextNode(' active benchmarks · ' + rowIds.length + ' frontier models · click any score cell for source/history modal · click model name for details'));
        el.appendChild(summary);

        this.PERF_SUITES.forEach(function(suite) {
            var activeBids = suite.benchmarks.filter(function(bid) {
                return rowIds.some(function(mid) { return scoreMap[mid + '|' + bid] !== undefined; });
            });
            if (activeBids.length === 0) return;

            var suiteRowIds = rowIds.filter(function(mid) {
                return activeBids.some(function(bid) { return scoreMap[mid + '|' + bid] !== undefined; });
            });
            if (suiteRowIds.length === 0) return;

            // Sort by sum-of-scores desc within suite
            suiteRowIds.sort(function(a, b) {
                var sa = activeBids.reduce(function(acc, bid) { var v = scoreMap[a + '|' + bid]; return acc + (v != null ? v : 0); }, 0);
                var sb2 = activeBids.reduce(function(acc, bid) { var v = scoreMap[b + '|' + bid]; return acc + (v != null ? v : 0); }, 0);
                if (sb2 !== sa) return sb2 - sa;
                return self._getModelName(a).localeCompare(self._getModelName(b));
            });

            var TOP_N = 25;
            var trimmed = suiteRowIds.length > TOP_N;
            if (trimmed) suiteRowIds = suiteRowIds.slice(0, TOP_N);

            // Per-benchmark max for color coding
            var maxes = {};
            activeBids.forEach(function(bid) {
                var max = 0;
                rowIds.forEach(function(mid) {
                    var v = scoreMap[mid + '|' + bid];
                    if (v != null && v > max) max = v;
                });
                maxes[bid] = max;
            });

            // Suite header
            var head = document.createElement('div');
            head.className = 'mt-6 mb-2';
            var title = document.createElement('h4');
            title.className = 'text-sm font-semibold text-gray-200';
            title.textContent = suite.label + '  (' + activeBids.length + ' benchmarks · ' + (trimmed ? 'top ' + TOP_N + ' / ' : '') + suiteRowIds.length + ' models)';
            head.appendChild(title);
            var note = document.createElement('p');
            note.className = 'text-xs text-gray-500';
            note.textContent = suite.note;
            head.appendChild(note);
            el.appendChild(head);

            var wrap = document.createElement('div');
            wrap.className = 'overflow-x-auto';
            var table = document.createElement('table');
            table.className = 'sota-table text-sm';

            var thead = document.createElement('thead');
            var hr = document.createElement('tr');
            var thM = document.createElement('th'); thM.textContent = 'Model'; hr.appendChild(thM);
            var thV = document.createElement('th'); thV.textContent = 'Vendor'; thV.style.fontSize = '11px'; hr.appendChild(thV);
            activeBids.forEach(function(bid) {
                var th = document.createElement('th');
                var b = self._benchmarks.find(function(x) { return x.id === bid; });
                th.textContent = b ? b.name : bid;
                th.style.fontSize = '10px';
                th.style.whiteSpace = 'nowrap';
                hr.appendChild(th);
            });
            thead.appendChild(hr);
            table.appendChild(thead);

            var tbody = document.createElement('tbody');
            suiteRowIds.forEach(function(mid) {
                var m = self._models.find(function(x) { return x.id === mid; });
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

                var tdV = document.createElement('td');
                '—'
                tdV.style.fontSize = '11px';
                tdV.style.color = Theme.textMuted;
                tdV.style.whiteSpace = 'nowrap';
                tr.appendChild(tdV);

                activeBids.forEach(function(bid) {
                    var td = document.createElement('td');
                    td.style.textAlign = 'center';
                    var v = scoreMap[mid + '|' + bid];
                    if (v != null) {
                        var bench = self._benchmarks.find(function(x) { return x.id === bid; });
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

    _populateBarSelect: function(benchIds, category) {
        var sel = document.getElementById('fc-bar-benchmark');
        if (!sel) return;
        var self = this;
        var prevVal = sel.value;
        sel.textContent = '';

        benchIds.forEach(function(bid) {
            var opt = document.createElement('option');
            opt.value = bid;
            opt.textContent = self._getBenchName(bid);
            sel.appendChild(opt);
        });

        // Restore previous selection if still valid, otherwise select default
        if (prevVal && benchIds.indexOf(prevVal) >= 0) {
            sel.value = prevVal;
        } else {
            // Default per category
            var defaults = { all: 'swe_bench_verified', coding: 'swe_bench_verified', cybersecurity: 'cybench', agent: 'browsecomp', math: 'aime_2025', multimodal: 'mmmu_pro', reasoning: 'gpqa_diamond' };
            var def = defaults[category] || benchIds[0];
            if (benchIds.indexOf(def) >= 0) sel.value = def;
        }

        // Attach change listener (remove old one first)
        var newSel = sel.cloneNode(true);
        sel.parentNode.replaceChild(newSel, sel);
        newSel.addEventListener('change', function() {
            self._renderBar(benchIds, category, newSel.value);
        });
    },

    _getBenchmarkIds: function(category) {
        if (category === 'all') {
            // Use the most commonly cited ones across all categories
            return [
                'gpqa_diamond', 'hle', 'mmlu_pro', 'mmmlu', 'aime_2025',
                'swe_bench_verified', 'swe_bench_pro', 'terminal_bench_2',
                'cybench', 'cybergym', 'firefox_147',
                'browsecomp', 'osworld_verified', 'mcp_atlas',
                'mmmu_pro', 'livecodebench', 'charxiv_reasoning'
            ];
        }
        return this.CORE_BENCHMARKS[category] || [];
    },

    _getScoreMap: function() {
        // Memoize — re-renders of the same tab hit this map repeatedly.
        if (this._scoreMapCache) return this._scoreMapCache;
        var map = {};
        var idx = (typeof App !== 'undefined' && App.getScoreIndex) ? App.getScoreIndex() : null;
        if (idx && idx.byModelBench) {
            Object.keys(idx.byModelBench).forEach(function(k) {
                map[k] = idx.byModelBench[k].value;
            });
        } else {
            this._scores.forEach(function(s) {
                map[s.model_id + '|' + s.benchmark_id] = s.value;
            });
        }
        this._scoreMapCache = map;
        return map;
    },

    _invalidateScoreMap: function() { this._scoreMapCache = null; },

    _getModelName: function(modelId) {
        var m = ((typeof App !== 'undefined' && App.idMap) ? App.idMap(this._models)[modelId] : this._models.find(function(m) { return m.id === modelId; }));
        return m ? m.name : modelId.split('/').pop();
    },

    _getBenchName: function(benchId) {
        var b = ((typeof App !== 'undefined' && App.idMap) ? App.idMap(this._benchmarks)[benchId] : this._benchmarks.find(function(b) { return b.id === benchId; }));
        return b ? b.name : benchId;
    },

    // Sort state for the heatmap table. key: 'model' | benchmarkId. dir: 'asc' | 'desc' | null.
    _sortState: { key: null, dir: null },

    _sortModels: function(modelIds, scoreMap) {
        var s = this._sortState;
        if (!s.key || !s.dir) return modelIds.slice();  // original order
        var self = this;
        var sorted = modelIds.slice();
        sorted.sort(function(a, b) {
            var va, vb;
            if (s.key === 'model') {
                va = self._getModelName(a).toLowerCase();
                vb = self._getModelName(b).toLowerCase();
                if (va < vb) return s.dir === 'asc' ? -1 : 1;
                if (va > vb) return s.dir === 'asc' ? 1 : -1;
                return 0;
            }
            // benchmark column: undefined sinks to bottom regardless of direction
            va = scoreMap[a + '|' + s.key];
            vb = scoreMap[b + '|' + s.key];
            var aNull = va === undefined, bNull = vb === undefined;
            if (aNull && bNull) return 0;
            if (aNull) return 1;
            if (bNull) return -1;
            return s.dir === 'asc' ? va - vb : vb - va;
        });
        return sorted;
    },

    _cycleSort: function(key) {
        var s = this._sortState;
        if (s.key !== key) {
            // New column: benchmarks start desc (highest first), model starts asc
            this._sortState = { key: key, dir: key === 'model' ? 'asc' : 'desc' };
        } else if (s.dir === 'desc') {
            this._sortState = { key: key, dir: 'asc' };
        } else if (s.dir === 'asc') {
            this._sortState = { key: null, dir: null };  // clear
        } else {
            this._sortState = { key: key, dir: key === 'model' ? 'asc' : 'desc' };
        }
    },

    _sortIndicator: function(key) {
        var s = this._sortState;
        if (s.key !== key) return '';
        return s.dir === 'asc' ? ' ▲' : s.dir === 'desc' ? ' ▼' : '';
    },

    _renderHeatmap: function(benchIds, category) {
        var container = document.getElementById('fc-heatmap');
        if (!container) return;
        container.textContent = '';

        var scoreMap = this._getScoreMap();
        var self = this;

        // Pool: composite expands beyond FRONTIER_MODELS to the full set of
        // models that have a score in the requested benchmarks (ECI: 109 models).
        var modelIds = this._modelsForCategory(category, benchIds).filter(function(mid) {
            return benchIds.some(function(bid) { return scoreMap[mid + '|' + bid] !== undefined; });
        });

        // Apply current sort
        modelIds = this._sortModels(modelIds, scoreMap);

        // Find max per benchmark for color scaling
        var maxes = {};
        benchIds.forEach(function(bid) {
            var max = 0;
            modelIds.forEach(function(mid) {
                var v = scoreMap[mid + '|' + bid];
                if (v !== undefined && v > max) max = v;
            });
            maxes[bid] = max;
        });

        var table = document.createElement('table');
        table.className = 'sota-table text-sm';
        table.style.fontSize = '12px';

        // Header
        var thead = document.createElement('thead');
        var hr = document.createElement('tr');
        var thCorner = document.createElement('th');
        thCorner.textContent = 'Model' + self._sortIndicator('model');
        thCorner.style.position = 'sticky';
        thCorner.style.left = '0';
        thCorner.style.zIndex = '10';
        thCorner.style.cursor = 'pointer';
        thCorner.setAttribute('role', 'button');
        thCorner.setAttribute('title', 'Click to sort by model name (asc → desc → off)');
        if (self._sortState.key === 'model') {
            thCorner.style.background = Theme.bgRaised;
            thCorner.style.color = Theme.accentBlue;
            thCorner.style.fontWeight = 'bold';
        } else {
            thCorner.style.background = Theme.bgSurface;
        }
        thCorner.addEventListener('click', function() {
            self._cycleSort('model');
            self._renderHeatmap(benchIds, category);
        });
        hr.appendChild(thCorner);

        benchIds.forEach(function(bid) {
            var th = document.createElement('th');
            th.style.fontSize = '10px';
            th.style.whiteSpace = 'nowrap';
            th.style.writingMode = 'vertical-lr';
            th.style.transform = 'rotate(180deg)';
            th.style.height = '120px';
            th.style.verticalAlign = 'bottom';
            th.style.padding = '4px 2px';
            th.style.cursor = 'pointer';
            th.setAttribute('role', 'button');
            th.setAttribute('title', 'Click to sort by ' + self._getBenchName(bid) + ' (desc → asc → off)');
            // Emphasize the currently-sorted column
            if (self._sortState.key === bid) {
                th.style.background = Theme.bgRaised;
                th.style.color = Theme.accentBlue;
                th.style.fontWeight = 'bold';
            }
            th.textContent = self._getBenchName(bid) + self._sortIndicator(bid);
            th.addEventListener('click', function() {
                self._cycleSort(bid);
                self._renderHeatmap(benchIds, category);
            });
            hr.appendChild(th);
        });
        thead.appendChild(hr);
        table.appendChild(thead);

        // Body
        var tbody = document.createElement('tbody');
        modelIds.forEach(function(mid) {
            var tr = document.createElement('tr');
            var tdName = document.createElement('td');
            tdName.textContent = self._getModelName(mid);
            tdName.style.whiteSpace = 'nowrap';
            tdName.style.fontWeight = '500';
            tdName.style.position = 'sticky';
            tdName.style.left = '0';
            tdName.style.background = Theme.bgSurface;
            tdName.style.zIndex = '5';
            tdName.style.cursor = 'pointer';
            tdName.setAttribute('role', 'button');
            tdName.setAttribute('title', mid + ' — 클릭하면 모델 상세');
            tdName.addEventListener('click', (function(modelId) {
                return function() {
                    if (typeof Modal !== 'undefined' && Modal.showModel) Modal.showModel(modelId);
                };
            })(mid));
            tr.appendChild(tdName);

            benchIds.forEach(function(bid) {
                var td = document.createElement('td');
                td.style.textAlign = 'center';
                td.style.padding = '4px 6px';
                td.style.minWidth = '55px';

                var v = scoreMap[mid + '|' + bid];
                if (v !== undefined) {
                    // Clickable → opens Modal.showScoreSource for this (model, benchmark) pair
                    td.style.cursor = 'pointer';
                    td.setAttribute('role', 'button');
                    td.setAttribute('title', '클릭하면 검증 소스와 수집일 표시');
                    td.addEventListener('click', (function(modelId, benchId) {
                        return function() {
                            if (typeof Modal !== 'undefined' && Modal.showScoreSource) {
                                Modal.showScoreSource(modelId, benchId);
                            }
                        };
                    })(mid, bid));
                    // Skip color-coding for non-percentage metrics
                    var isSpecial = (bid === 'vending_bench_2' || bid === 'gdpval_aa' || bid === 'gdpval_aa_v2_1_elo' || bid === 'aa_briefcase_v1_1' || bid === 'aa_briefcase_v1_1_analytical_quality_elo' || bid === 'aa_briefcase_v1_1_presentation_elo' || bid === 'metr_time_horizons' || bid === 'livecodebench');
                    var displayVal = v;

                    if (isSpecial) {
                        if (bid === 'vending_bench_2') displayVal = '$' + Math.round(v);
                        else if (bid === 'gdpval_aa' || bid === 'gdpval_aa_v2_1_elo' || bid === 'aa_briefcase_v1_1' || bid === 'aa_briefcase_v1_1_analytical_quality_elo' || bid === 'aa_briefcase_v1_1_presentation_elo' || bid === 'livecodebench') displayVal = Math.round(v);
                        else displayVal = v.toFixed(1);
                        td.textContent = displayVal;
                        td.style.color = Theme.textSecondary;
                    } else {
                        td.textContent = v.toFixed(1);
                        var ratio = maxes[bid] > 0 ? v / maxes[bid] : 0;
                        if (ratio >= 0.98) {
                            td.style.background = 'rgba(16, 185, 129, 0.35)';
                            td.style.color = Theme.accentEmerald;
                            td.style.fontWeight = 'bold';
                        } else if (ratio >= 0.90) {
                            td.style.background = 'rgba(59, 130, 246, 0.2)';
                            td.style.color = Theme.accentBlue;
                        } else if (ratio >= 0.75) {
                            td.style.background = 'rgba(245, 158, 11, 0.15)';
                            td.style.color = Theme.accentAmber;
                        } else {
                            td.style.color = Theme.textMuted;
                        }
                    }
                } else {
                    td.textContent = '\u2014';
                    td.style.color = Theme.borderStrong;
                }
                tr.appendChild(td);
            });
            tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        container.appendChild(table);
    },

    _renderRadar: function(benchIds, category) {
        var el = document.getElementById('fc-radar');
        if (!el) return;
        var chart = echarts.init(el);
        var self = this;
        var scoreMap = this._getScoreMap();

        // Pick top models with most coverage for radar (max 6) — class-filter applied
        var coverage = {};
        var filtered = this._filteredModels();
        filtered.forEach(function(mid) {
            var cnt = 0;
            benchIds.forEach(function(bid) { if (scoreMap[mid + '|' + bid] !== undefined) cnt++; });
            coverage[mid] = cnt;
        });

        var topModels = filtered.slice().sort(function(a, b) {
            return coverage[b] - coverage[a];
        }).filter(function(mid) { return coverage[mid] >= 3; }).slice(0, 6);

        // Filter benchIds to only those with % scores (exclude vending_bench, gdpval etc)
        var radarBench = benchIds.filter(function(bid) {
            return bid !== 'vending_bench_2' && bid !== 'gdpval_aa' && bid !== 'gdpval_aa_v2_1_elo' && bid !== 'aa_briefcase_v1_1' && bid !== 'aa_briefcase_v1_1_analytical_quality_elo' && bid !== 'aa_briefcase_v1_1_presentation_elo' && bid !== 'metr_time_horizons' && bid !== 'livecodebench';
        });

        // Calculate per-axis max dynamically
        var indicators = radarBench.map(function(bid) {
            var name = self._getBenchName(bid);
            name = name.replace('SWE-bench ', 'SWE-').replace('Terminal-Bench ', 'T-Bench ').replace("Humanity's Last Exam", 'HLE');
            var axisMax = 0;
            topModels.forEach(function(mid) {
                var v = (scoreMap[mid + '|' + bid]) || 0;
                if (v > axisMax) axisMax = v;
            });
            if (axisMax <= 100) axisMax = 100;
            else axisMax = Math.ceil(axisMax / 100) * 100;
            return { name: name, max: axisMax };
        });

        var series = [{
            type: 'radar',
            data: topModels.map(function(mid, i) {
                var color = Theme.rankColor(i);
                return {
                    name: self._getModelName(mid),
                    value: radarBench.map(function(bid) {
                        return scoreMap[mid + '|' + bid] || 0;
                    }),
                    lineStyle: { color: color, width: 2 },
                    itemStyle: { color: color },
                    areaStyle: { color: color, opacity: 0.06 }
                };
            })
        }];

        chart.setOption({
            backgroundColor: 'transparent',
            title: { text: 'Radar — ' + (category === 'all' ? 'Core' : category.charAt(0).toUpperCase() + category.slice(1)), left: 'center', textStyle: { color: Theme.textPrimary, fontSize: 13 } },
            tooltip: {},
            legend: {
                data: topModels.map(function(mid) { return self._getModelName(mid); }),
                textStyle: { color: Theme.textMuted, fontSize: 10 }, bottom: 0
            },
            radar: {
                indicator: indicators, shape: 'polygon', splitNumber: 5,
                axisName: { color: Theme.textMuted, fontSize: 9 },
                splitLine: { lineStyle: { color: Theme.border } },
                splitArea: { areaStyle: { color: ['transparent'] } },
                axisLine: { lineStyle: { color: Theme.borderStrong } }
            },
            series: series
        });
        window.addEventListener('resize', function() { chart.resize(); });
    },

    _renderBar: function(benchIds, category, selectedBenchId) {
        var el = document.getElementById('fc-bar');
        if (!el) return;
        var chart = echarts.init(el);
        var self = this;
        var scoreMap = this._getScoreMap();

        // Use selected benchmark, or default per category
        var primaryBench = selectedBenchId || benchIds[0];
        if (!selectedBenchId) {
            var defaults = { all: 'swe_bench_verified', coding: 'swe_bench_verified', cybersecurity: 'cybench', agent: 'browsecomp', math: 'aime_2025', multimodal: 'mmmu_pro', reasoning: 'gpqa_diamond' };
            primaryBench = defaults[category] || benchIds[0];
        }

        // Get all models with this benchmark score, sorted desc (class-filter applied)
        var entries = [];
        this._filteredModels().forEach(function(mid) {
            var v = scoreMap[mid + '|' + primaryBench];
            if (v !== undefined) entries.push({ mid: mid, val: v });
        });
        entries.sort(function(a, b) { return b.val - a.val; });

        var colors = entries.map(function(e, i) {
            return i < 3 ? Theme.series[i] : Theme.textDim;
        });

        chart.setOption({
            backgroundColor: 'transparent',
            title: { text: self._getBenchName(primaryBench) + ' — Ranking', left: 'center', textStyle: { color: Theme.textPrimary, fontSize: 13 } },
            tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
            grid: { left: 8, right: 16, bottom: 40, top: 40, containLabel: true },
            xAxis: {
                type: 'category',
                data: entries.map(function(e) { return self._getModelName(e.mid); }),
                axisLabel: { color: Theme.textMuted, fontSize: 9, rotate: 35 },
                axisLine: { lineStyle: { color: Theme.borderStrong } }
            },
            yAxis: {
                type: 'value',
                axisLabel: { color: Theme.textMuted },
                splitLine: { lineStyle: { color: Theme.border } }
            },
            series: [{
                type: 'bar',
                data: entries.map(function(e, i) {
                    return { value: e.val, itemStyle: { color: colors[i] } };
                }),
                label: { show: true, position: 'top', color: Theme.textSecondary, fontSize: 10, formatter: function(p) { return p.value.toFixed(1); } }
            }]
        });
        window.addEventListener('resize', function() { chart.resize(); });
    }
};
