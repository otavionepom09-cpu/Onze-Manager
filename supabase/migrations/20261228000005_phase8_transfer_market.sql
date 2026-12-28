-- ============================================================================
-- ONZE MANAGER — FASE 8: MERCADO DE TRANSFERÊNCIAS E EXTRATO REAL
-- ============================================================================

CREATE OR REPLACE FUNCTION public.transfer_player(
  p_save_id UUID,
  p_player_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_buyer_club_id UUID;
  v_seller_club_id UUID;
  v_base_price BIGINT;
  v_price BIGINT;
  v_market_mode TEXT;
  v_current_date DATE;
  v_player_name TEXT;
  v_buyer_balance BIGINT;
  v_seller_balance BIGINT;
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT market_mode, "current_date"
    INTO v_market_mode, v_current_date
  FROM public.saves
  WHERE id = p_save_id AND user_id = v_auth_uid;

  IF v_current_date IS NULL THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT club_id INTO v_buyer_club_id
  FROM public.managers WHERE save_id = p_save_id LIMIT 1;

  IF v_buyer_club_id IS NULL THEN
    RAISE EXCEPTION 'Manager not found';
  END IF;

  SELECT sp.club_id, p.value, (p.first_name || ' ' || p.last_name)
    INTO v_seller_club_id, v_base_price, v_player_name
  FROM public.save_players sp
  JOIN public.players p ON p.id = sp.player_id
  WHERE sp.save_id = p_save_id AND sp.player_id = p_player_id
  FOR UPDATE OF sp;

  IF v_base_price IS NULL THEN
    RAISE EXCEPTION 'Player not found in save';
  END IF;

  IF v_seller_club_id = v_buyer_club_id THEN
    RETURN jsonb_build_object('error', 'Este jogador já pertence ao seu clube.');
  END IF;

  -- Modo facilitado reduz exigência financeira em 20% sem alterar atributos do atleta
  v_price := CASE
    WHEN v_market_mode = 'ACCESSIBLE' THEN GREATEST(50000, round(v_base_price * 0.8)::bigint)
    ELSE v_base_price
  END;

  SELECT finance_balance INTO v_buyer_balance
  FROM public.save_clubs
  WHERE save_id = p_save_id AND club_id = v_buyer_club_id
  FOR UPDATE;

  IF v_buyer_balance < v_price THEN
    RETURN jsonb_build_object('error', 'Saldo insuficiente para esta contratação.');
  END IF;

  UPDATE public.save_clubs
  SET finance_balance = finance_balance - v_price
  WHERE save_id = p_save_id AND club_id = v_buyer_club_id;

  INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
  VALUES (p_save_id, v_buyer_club_id, v_current_date, 'TRANSFERS', -v_price, 'Contratação: ' || v_player_name);

  IF v_seller_club_id IS NOT NULL THEN
    SELECT finance_balance INTO v_seller_balance
    FROM public.save_clubs
    WHERE save_id = p_save_id AND club_id = v_seller_club_id
    FOR UPDATE;

    IF v_seller_balance IS NOT NULL THEN
      UPDATE public.save_clubs
      SET finance_balance = finance_balance + v_price
      WHERE save_id = p_save_id AND club_id = v_seller_club_id;

      INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
      VALUES (p_save_id, v_seller_club_id, v_current_date, 'TRANSFERS', v_price, 'Venda: ' || v_player_name);
    END IF;
  END IF;

  UPDATE public.save_players
  SET club_id = v_buyer_club_id, squad_status = 'RESERVE'
  WHERE save_id = p_save_id AND player_id = p_player_id;

  UPDATE public.saves SET updated_at = timezone('utc'::text, now()) WHERE id = p_save_id;

  RETURN jsonb_build_object('success', true, 'price', v_price);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
