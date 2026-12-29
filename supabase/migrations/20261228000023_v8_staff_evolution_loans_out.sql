-- ============================================================================
-- ONZE MANAGER v8.0 — COMISSÃO TÉCNICA, EVOLUÇÃO DINÂMICA (QUE ULTRAPASSA POTENCIAL),
-- EMPRÉSTIMO DE JOIAS PARA EVOLUIR E RETROSPECTO HISTÓRICO
-- ============================================================================

-- 1. COMISSÃO TÉCNICA EM SAVE_CLUBS (4 CARGOS, 1 A 5 ESTRELAS)
ALTER TABLE public.save_clubs
  ADD COLUMN IF NOT EXISTS staff_assistant_level INTEGER NOT NULL DEFAULT 1 CHECK (staff_assistant_level BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS staff_fitness_level INTEGER NOT NULL DEFAULT 1 CHECK (staff_fitness_level BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS staff_gk_level INTEGER NOT NULL DEFAULT 1 CHECK (staff_gk_level BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS staff_youth_dev_level INTEGER NOT NULL DEFAULT 1 CHECK (staff_youth_dev_level BETWEEN 1 AND 5);

-- 2. EMPRÉSTIMO DE SAÍDA (EMPRESTAR JOIAS DO SEU ELENCO PARA EVOLUIR)
ALTER TABLE public.save_players
  ADD COLUMN IF NOT EXISTS loaned_out_from_club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS loaned_out_date DATE,
  ADD COLUMN IF NOT EXISTS season_growth INTEGER NOT NULL DEFAULT 0;

-- 3. RPC: CONTRATAR / EVOLUIR MEMBRO DA COMISSÃO TÉCNICA (1 A 5 ESTRELAS)
CREATE OR REPLACE FUNCTION public.hire_staff_member(
  p_save_id UUID,
  p_role TEXT
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_club_id UUID;
  v_date DATE;
  v_balance BIGINT;
  v_current_level INTEGER;
  v_cost BIGINT;
  v_label TEXT;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", m.club_id, sc.finance_balance,
    CASE p_role
      WHEN 'ASSISTANT' THEN sc.staff_assistant_level
      WHEN 'FITNESS' THEN sc.staff_fitness_level
      WHEN 'GK_COACH' THEN sc.staff_gk_level
      WHEN 'YOUTH_DEV' THEN sc.staff_youth_dev_level
      ELSE NULL
    END
  INTO v_date, v_club_id, v_balance, v_current_level
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL OR v_current_level IS NULL THEN
    RETURN jsonb_build_object('error', 'Cargo de comissão técnica inválido.');
  END IF;

  IF v_current_level >= 5 THEN
    RETURN jsonb_build_object('error', 'Este profissional já é nível máximo (5 estrelas — Elite Mundial).');
  END IF;

  v_cost := v_current_level * 900000;
  IF v_balance < v_cost THEN
    RETURN jsonb_build_object('error', 'Saldo insuficiente para contratar comissão técnica deste nível.');
  END IF;

  v_label := CASE p_role
    WHEN 'ASSISTANT' THEN 'Auxiliar Tático'
    WHEN 'FITNESS' THEN 'Preparador Físico'
    WHEN 'GK_COACH' THEN 'Treinador de Goleiros'
    ELSE 'Coordenador de Desenvolvimento'
  END;

  UPDATE public.save_clubs
  SET
    finance_balance = finance_balance - v_cost,
    staff_assistant_level = CASE WHEN p_role = 'ASSISTANT' THEN staff_assistant_level + 1 ELSE staff_assistant_level END,
    staff_fitness_level = CASE WHEN p_role = 'FITNESS' THEN staff_fitness_level + 1 ELSE staff_fitness_level END,
    staff_gk_level = CASE WHEN p_role = 'GK_COACH' THEN staff_gk_level + 1 ELSE staff_gk_level END,
    staff_youth_dev_level = CASE WHEN p_role = 'YOUTH_DEV' THEN staff_youth_dev_level + 1 ELSE staff_youth_dev_level END
  WHERE save_id = p_save_id AND club_id = v_club_id;

  INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
  VALUES (p_save_id, v_club_id, v_date, 'STAFF', -v_cost, 'Comissão Técnica: ' || v_label || ' (' || (v_current_level + 1) || '★)');

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'CAREER', 'Novo ' || v_label || ' (' || (v_current_level + 1) || '★)', 'O clube reforçou sua comissão técnica. A evolução dos atletas e o teto de potencial do elenco foram elevados!');

  RETURN jsonb_build_object('success', true, 'new_level', v_current_level + 1);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.hire_staff_member(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hire_staff_member(uuid, text) TO authenticated;

-- 4. RPC: APLICAR EVOLUÇÃO EXTRAORDINÁRIA DE TEMPORADA (DEPENDENTE DA COMISSÃO TÉCNICA)
-- Comissão 1-2★: trava 3-4 pontos abaixo do potencial.
-- Comissão 3★: atinge o potencial.
-- Comissão 4-5★: PODE ULTRAPASSAR o potencial inicial (+3 a +6 OVR acima do potential, até 99)!
CREATE OR REPLACE FUNCTION public.apply_season_development(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_club_id UUID;
  v_date DATE;
  v_avg_staff NUMERIC;
  v_dev_level INTEGER;
  v_gk_level INTEGER;
  v_train_level INTEGER;
  v_rec RECORD;
  v_effective_cap INTEGER;
  v_gain INTEGER;
  v_evolved_count INTEGER := 0;
  v_breakthrough_name TEXT := NULL;
  v_breakthrough_gain INTEGER := 0;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", m.club_id,
    (sc.staff_assistant_level + sc.staff_fitness_level + sc.staff_gk_level + sc.staff_youth_dev_level) / 4.0,
    sc.staff_youth_dev_level, sc.staff_gk_level, COALESCE(sc.training_level, 1)
  INTO v_date, v_club_id, v_avg_staff, v_dev_level, v_gk_level, v_train_level
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  FOR v_rec IN
    SELECT sp.player_id, sp.current_overall, sp.squad_status, sp.morale,
           p.age, p.potential, p.position, trim(p.first_name || ' ' || p.last_name) AS pname
    FROM public.save_players sp
    JOIN public.players p ON p.id = sp.player_id
    WHERE sp.save_id = p_save_id AND sp.club_id = v_club_id
  LOOP
    -- Define teto real conforme qualidade da comissão técnica
    IF v_avg_staff < 2.5 THEN
      v_effective_cap := GREATEST(v_rec.current_overall, v_rec.potential - 4);
    ELSIF v_avg_staff < 3.5 THEN
      v_effective_cap := v_rec.potential;
    ELSIF v_avg_staff < 4.5 THEN
      v_effective_cap := LEAST(97, v_rec.potential + 3);
    ELSE
      -- Comissão 5★ de elite mundial: permite superar potencial em até +6 pontos!
      v_effective_cap := LEAST(99, v_rec.potential + 6);
    END IF;

    -- Jogadores mais jovens e titulares/banco evoluem mais; 33+ tendem a manter ou cair 1
    IF v_rec.age <= 26 AND v_rec.current_overall < v_effective_cap THEN
      v_gain := 1
        + CASE WHEN v_rec.squad_status = 'STARTING' THEN 1 ELSE 0 END
        + CASE WHEN v_avg_staff >= 3.5 THEN 1 ELSE 0 END
        + CASE WHEN v_dev_level >= 4 AND v_rec.age <= 22 THEN 1 ELSE 0 END
        + CASE WHEN v_rec.position = 'GK' AND v_gk_level >= 4 THEN 1 ELSE 0 END
        + CASE WHEN v_train_level >= 4 THEN 1 ELSE 0 END;

      v_gain := LEAST(v_gain, v_effective_cap - v_rec.current_overall);
      IF v_gain > 0 THEN
        UPDATE public.save_players
        SET current_overall = current_overall + v_gain, season_growth = season_growth + v_gain
        WHERE save_id = p_save_id AND player_id = v_rec.player_id;
        v_evolved_count := v_evolved_count + 1;
        IF v_gain > v_breakthrough_gain THEN
          v_breakthrough_gain := v_gain;
          v_breakthrough_name := v_rec.pname || ' (+' || v_gain || ' OVR)';
        END IF;
      END IF;
    ELSIF v_rec.age >= 34 AND v_avg_staff < 4.0 THEN
      UPDATE public.save_players
      SET current_overall = GREATEST(45, current_overall - 1), season_growth = season_growth - 1
      WHERE save_id = p_save_id AND player_id = v_rec.player_id;
    END IF;
  END LOOP;

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (
    p_save_id, v_date, 'CAREER',
    'Relatório de Evolução da Comissão Técnica (' || round(v_avg_staff, 1) || '★)',
    v_evolved_count || ' atletas evoluíram sob o comando da sua comissão técnica!' ||
    CASE WHEN v_breakthrough_name IS NOT NULL THEN ' Destaque extraordinário: ' || v_breakthrough_name || '.' ELSE '' END
  );

  RETURN jsonb_build_object('success', true, 'evolved', v_evolved_count, 'breakthrough', v_breakthrough_name);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.apply_season_development(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_season_development(uuid) TO authenticated;

-- 5. RPC: EMPRESTAR JOIA DO SEU ELENCO PARA EVOLUIR EM OUTRO CLUBE
CREATE OR REPLACE FUNCTION public.loan_out_player(
  p_save_id UUID,
  p_player_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_date DATE;
  v_user_club_id UUID;
  v_dest_club_id UUID;
  v_dest_club_name TEXT;
  v_player_name TEXT;
  v_squad_count INTEGER;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", m.club_id INTO v_date, v_user_club_id
  FROM public.saves s JOIN public.managers m ON m.save_id = s.id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid LIMIT 1;
  IF v_user_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT count(*) INTO v_squad_count
  FROM public.save_players WHERE save_id = p_save_id AND club_id = v_user_club_id;
  IF v_squad_count <= 15 THEN
    RETURN jsonb_build_object('error', 'Mantenha pelo menos 15 jogadores no elenco antes de emprestar atletas.');
  END IF;

  SELECT trim(p.first_name || ' ' || p.last_name) INTO v_player_name
  FROM public.save_players sp JOIN public.players p ON p.id = sp.player_id
  WHERE sp.save_id = p_save_id AND sp.club_id = v_user_club_id AND sp.player_id = p_player_id;
  IF v_player_name IS NULL THEN RETURN jsonb_build_object('error', 'Atleta não encontrado no seu elenco.'); END IF;

  SELECT c.id, c.name INTO v_dest_club_id, v_dest_club_name
  FROM public.clubs c
  WHERE c.id <> v_user_club_id AND c.reputation BETWEEN 45 AND 74
  ORDER BY random() LIMIT 1;

  UPDATE public.save_players
  SET
    club_id = v_dest_club_id,
    squad_status = 'STARTING',
    loaned_out_from_club_id = v_user_club_id,
    loaned_out_date = v_date
  WHERE save_id = p_save_id AND player_id = p_player_id;

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'TRANSFER', 'Empréstimo de desenvolvimento: ' || v_player_name, v_player_name || ' foi emprestado ao ' || v_dest_club_name || ' para ganhar rodagem e evoluir!');

  RETURN jsonb_build_object('success', true, 'destClub', v_dest_club_name);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.loan_out_player(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.loan_out_player(uuid, uuid) TO authenticated;

-- 6. RPC: CHAMAR JOIA EMPRESTADA DE VOLTA (COM EVOLUÇÃO REAL DE +2 A +4 OVR!)
CREATE OR REPLACE FUNCTION public.recall_loaned_player(
  p_save_id UUID,
  p_player_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_date DATE;
  v_user_club_id UUID;
  v_loan_date DATE;
  v_days INTEGER;
  v_gain INTEGER;
  v_player_name TEXT;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", m.club_id INTO v_date, v_user_club_id
  FROM public.saves s JOIN public.managers m ON m.save_id = s.id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid LIMIT 1;
  IF v_user_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT sp.loaned_out_date, trim(p.first_name || ' ' || p.last_name)
    INTO v_loan_date, v_player_name
  FROM public.save_players sp JOIN public.players p ON p.id = sp.player_id
  WHERE sp.save_id = p_save_id AND sp.player_id = p_player_id AND sp.loaned_out_from_club_id = v_user_club_id;

  IF v_player_name IS NULL THEN RETURN jsonb_build_object('error', 'Jogador emprestado não encontrado.'); END IF;

  v_days := GREATEST(0, v_date - COALESCE(v_loan_date, v_date));
  v_gain := CASE
    WHEN v_days >= 180 THEN 4
    WHEN v_days >= 90 THEN 3
    WHEN v_days >= 30 THEN 2
    ELSE 1
  END;

  UPDATE public.save_players
  SET
    club_id = v_user_club_id,
    squad_status = 'RESERVE',
    loaned_out_from_club_id = NULL,
    loaned_out_date = NULL,
    current_overall = LEAST(99, current_overall + v_gain),
    season_growth = season_growth + v_gain,
    morale = 95
  WHERE save_id = p_save_id AND player_id = p_player_id;

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'TRANSFER', 'Retorno de empréstimo: ' || v_player_name || ' (+' || v_gain || ' OVR)', v_player_name || ' retornou mais experiente ao elenco após ganhar minutos no empréstimo!');

  RETURN jsonb_build_object('success', true, 'gain', v_gain, 'playerName', v_player_name);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.recall_loaned_player(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recall_loaned_player(uuid, uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
