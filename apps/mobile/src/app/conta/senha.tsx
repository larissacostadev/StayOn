import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ApiError } from '@/api/client';
import { useChangePassword, useMe } from '@/api/hooks';
import { Button } from '@/components/Button';
import { Field, Switch } from '@/components/Controls';
import { useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Card, GradientBox, Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const RULES: [string, (s: string) => boolean][] = [
  ['Pelo menos 8 caracteres', (s) => s.length >= 8],
  ['Pelo menos uma letra', (s) => /\p{L}/u.test(s)],
  ['Pelo menos um número', (s) => /\d/.test(s)],
  ['Maiúsculas e um símbolo (!@#…)', (s) => /[A-Z]/.test(s) && /[^A-Za-z0-9]/.test(s)],
];
const STRENGTH = ['Fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'];

export default function AlterarSenha() {
  const t = useTheme();
  const toast = useToast();
  const change = useChangePassword();
  const me = useMe();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [conf, setConf] = useState('');
  const [show, setShow] = useState({ cur: false, next: false, conf: false });
  const [others, setOthers] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const passed = RULES.map(([, f]) => f(next));
  const score = passed.filter(Boolean).length;
  const required = passed.slice(0, 3).every(Boolean);
  const same = !!conf && conf === next;
  const eye = (k: keyof typeof show, l: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${show[k] ? 'Esconder' : 'Mostrar'} ${l}`} onPress={() => setShow((o) => ({ ...o, [k]: !o[k] }))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="eye" size={20} color={t.muted} />
    </Pressable>
  );
  const submit = () => {
    const e: Record<string, string> = {};
    if (!cur) e.current = 'Digite a senha atual';
    if (!required) e.next = 'A nova senha não cumpre os requisitos';
    if (!same) e.confirm = 'As senhas não são iguais';
    setErrors(e);
    if (Object.keys(e).length) return;
    change.mutate({ current: cur, next, confirm: conf, signOutOthers: others }, {
      onSuccess: (r) => { toast(r.sessionsClosed ? `Senha alterada. ${r.sessionsClosed} ${r.sessionsClosed === 1 ? 'outro aparelho saiu' : 'outros aparelhos saíram'} da conta.` : 'Senha alterada.'); router.back(); },
      onError: (err) => {
        if (err instanceof ApiError && err.details?.length) setErrors(Object.fromEntries(err.details.map((d) => [d.path ?? '', d.message])));
        else toast(err.message, 'error');
      },
    });
  };
  return (
    <Screen bottom={<Button title="Alterar senha" icon="key" full loading={change.isPending} onPress={submit} />}>
      <TopBar title="ALTERAR SENHA" />
      <Note icon="shield">Por segurança, confirme a senha atual antes de criar uma nova.</Note>
      <Field label="Senha atual" value={cur} onChangeText={setCur} secureTextEntry={!show.cur} autoCapitalize="none" textContentType="password" right={eye('cur', 'senha atual')} error={errors.current} />
      <Pressable style={{ alignSelf: 'flex-end', marginTop: -8 }} onPress={() => router.push({ pathname: '/onboarding/esqueci', params: { email: me.data?.profile.email ?? '' } })}>
        <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="brasa">Esqueci minha senha atual</T>
      </Pressable>
      <Field label="Nova senha" value={next} onChangeText={setNext} secureTextEntry={!show.next} autoCapitalize="none" textContentType="newPassword" right={eye('next', 'nova senha')} error={errors.next} />
      <Card pad={16} gap={12}>
        <View style={{ gap: 6 }}>
          <Row>
            <T style={{ flex: 1, fontSize: 12, fontFamily: fonts.semibold }} tone="text2">Força da senha</T>
            {next ? <T style={{ fontSize: 12, fontFamily: fonts.bold, color: score >= 3 ? t.okText : t.brasaText }}>{STRENGTH[score]}</T> : null}
          </Row>
          <Row gap={4}>{[0, 1, 2, 3].map((i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: i < score ? brand.accent : t.trackSoft }} />)}</Row>
        </View>
        <View style={{ gap: 6 }}>
          {RULES.map(([l], i) => (
            <Row key={l} gap={8}>
              {passed[i] ? <GradientBox style={{ width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={12} strokeWidth={3.2} /></GradientBox>
                : <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: t.borderStrong }} />}
              <T style={{ fontSize: 13, color: passed[i] ? t.text : t.muted }}>{l}{i === 3 ? ' · recomendado' : ''}</T>
            </Row>
          ))}
        </View>
      </Card>
      <Field label="Confirmar nova senha" value={conf} onChangeText={setConf} secureTextEntry={!show.conf} autoCapitalize="none" textContentType="newPassword" right={eye('conf', 'confirmação')} error={errors.confirm} />
      {same ? <Row gap={6} style={{ marginTop: -8 }}><Icon name="check" size={16} color={t.okText} strokeWidth={3} /><T style={{ fontSize: 13, fontFamily: fonts.semibold, color: t.okText }}>As senhas são iguais</T></Row> : null}
      <Card pad={16}>
        <Row gap={12}>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontSize: 15, fontFamily: fonts.bold }}>Sair dos outros aparelhos</T>
            <T v="caption" tone="text2">Recomendado se você acha que alguém sabe a sua senha.</T>
          </View>
          <Switch value={others} onChange={setOthers} label="Sair dos outros aparelhos" />
        </Row>
      </Card>
    </Screen>
  );
}
