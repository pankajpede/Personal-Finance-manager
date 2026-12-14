import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  TextInput,
  TextInputKeyPressEventData,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, Eye, EyeOff, Lightbulb, Lock, Mail, User } from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { Button, Label, Text } from '../../services/UIComponents';
import { signUpSchema } from '../../schemas/auth';
import {
  resendSignupConfirmation,
  signUpWithEmail,
  verifySignupOtp,
} from '../../services/supabase/auth';

type AuthScreenNavigationProp = NativeStackNavigationProp<RootStackParamList>;

const OTP_LENGTH = 6;

export default function SignUpScreen() {
  const navigation = useNavigation<AuthScreenNavigationProp>();

  const [step, setStep] = useState<'FORM' | 'VERIFY_OTP'>('FORM');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [nameFocused, setNameFocused] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmPasswordFocused, setConfirmPasswordFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const otpRefs = useRef<Array<TextInput | null>>([]);

  const handleSignUp = async () => {
    setErrorMessage(null);
    const parsed = signUpSchema.safeParse({ fullName, email, password, confirmPassword });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'Please check your details');
      return;
    }

    try {
      setIsSubmitting(true);
      const result = await signUpWithEmail(
        parsed.data.email,
        parsed.data.password,
        parsed.data.fullName || undefined,
      );

      if (result.needsEmailConfirmation) {
        setStep('VERIFY_OTP');
        return;
      }

      navigation.reset({ index: 0, routes: [{ name: 'ClientTabs' }] });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to create account');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMessage(null);
    const code = otp.join('');
    if (code.length !== OTP_LENGTH) {
      setErrorMessage(`Enter the ${OTP_LENGTH}-digit verification code from your email`);
      return;
    }

    try {
      setIsSubmitting(true);
      await verifySignupOtp(email, code);
      navigation.reset({ index: 0, routes: [{ name: 'ClientTabs' }] });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid or expired code');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    setErrorMessage(null);
    try {
      setIsSubmitting(true);
      await resendSignupConfirmation(email);
      Alert.alert('Verification Sent', 'A new verification email has been sent.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to resend code');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpChange = (text: string, index: number) => {
    const digitsOnly = text.replace(/[^0-9]/g, '');
    if (digitsOnly.length > 1) {
      const next = [...otp];
      for (let i = 0; i < OTP_LENGTH - index && i < digitsOnly.length; i += 1) {
        next[index + i] = digitsOnly[i] ?? '';
      }
      setOtp(next);
      otpRefs.current[Math.min(index + digitsOnly.length, OTP_LENGTH - 1)]?.focus();
      return;
    }
    const next = [...otp];
    next[index] = digitsOnly;
    setOtp(next);
    if (digitsOnly.length === 1 && index < OTP_LENGTH - 1) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (
    e: NativeSyntheticEvent<TextInputKeyPressEventData>,
    index: number,
  ) => {
    if (e.nativeEvent.key === 'Backspace' && otp[index] === '' && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="px-6 pt-2 pb-2">
        <Button
          variant="ghost"
          size="icon"
          onPress={() => (step === 'VERIFY_OTP' ? setStep('FORM') : navigation.goBack())}
          className="-ml-2">
          <ChevronLeft color="black" size={24} />
        </Button>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View className="px-6 pb-10">
            <View className="mb-8">
              <View className="flex-row items-center justify-start">
                <View className="w-10 h-10 bg-primary rounded-lg mr-3 items-center justify-center">
                  <Lightbulb color="white" size={17} />
                </View>
                <Text className="text-2xl font-bold text-primary">
                  {step === 'FORM' ? 'Register' : 'Verify Email'}
                </Text>
              </View>
              <Text className="text-start text-gray-500 text-lg pr-4 mt-2">
                {step === 'FORM'
                  ? 'Create your account'
                  : `Enter the 6-digit code sent to ${email} (or tap the link in your email, then sign in).`}
              </Text>
            </View>

            {errorMessage ? (
              <View className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3">
                <Text className="text-red-700 text-sm">{errorMessage}</Text>
              </View>
            ) : null}

            {step === 'FORM' ? (
              <View className="gap-5">
                <View>
                  <Label className="mb-2 ml-1 text-gray-800 text-md">Full Name (optional)</Label>
                  <View
                    className={`flex-row items-center border rounded-xl px-4 py-1 gap-3 bg-white ${
                      nameFocused ? 'border-primary' : 'border-gray-300'
                    }`}>
                    <User size={20} color={nameFocused ? '#0A66C2' : '#9CA3AF'} />
                    <TextInput
                      placeholder="Your name"
                      className="flex-1 text-base text-primary"
                      placeholderTextColor="#a1a1aa"
                      value={fullName}
                      onChangeText={setFullName}
                      onFocus={() => setNameFocused(true)}
                      onBlur={() => setNameFocused(false)}
                      editable={!isSubmitting}
                    />
                  </View>
                </View>

                <View>
                  <Label className="mb-2 ml-1 text-gray-800 text-md">Enter your email</Label>
                  <View
                    className={`flex-row items-center border rounded-xl px-4 py-1 gap-3 bg-white ${
                      emailFocused ? 'border-primary' : 'border-gray-300'
                    }`}>
                    <Mail size={20} color={emailFocused ? '#0A66C2' : '#9CA3AF'} />
                    <TextInput
                      placeholder="example@example.com"
                      className="flex-1 text-base text-primary"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholderTextColor="#a1a1aa"
                      value={email}
                      onChangeText={setEmail}
                      onFocus={() => setEmailFocused(true)}
                      onBlur={() => setEmailFocused(false)}
                      editable={!isSubmitting}
                    />
                  </View>
                </View>

                <View>
                  <Label className="mb-2 ml-1 text-gray-800 text-md">Enter your password</Label>
                  <View
                    className={`flex-row items-center border rounded-xl px-4 py-1 gap-3 bg-white ${
                      passwordFocused ? 'border-primary' : 'border-gray-300'
                    }`}>
                    <Lock size={20} color={passwordFocused ? '#0A66C2' : '#9CA3AF'} />
                    <TextInput
                      placeholder="•••••••"
                      className="flex-1 text-base text-primary"
                      secureTextEntry={!showPassword}
                      placeholderTextColor="#a1a1aa"
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => setPasswordFocused(true)}
                      onBlur={() => setPasswordFocused(false)}
                      editable={!isSubmitting}
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                      {showPassword ? (
                        <EyeOff color="#9CA3AF" size={20} />
                      ) : (
                        <Eye color="#9CA3AF" size={20} />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

                <View>
                  <Label className="mb-2 ml-1 text-gray-800 text-md">Re-Enter your password</Label>
                  <View
                    className={`flex-row items-center border rounded-xl px-4 py-1 gap-3 bg-white ${
                      confirmPasswordFocused ? 'border-primary' : 'border-gray-300'
                    }`}>
                    <Lock size={20} color={confirmPasswordFocused ? '#0A66C2' : '#9CA3AF'} />
                    <TextInput
                      placeholder="•••••••"
                      className="flex-1 text-base text-primary"
                      secureTextEntry={!showConfirmPassword}
                      placeholderTextColor="#a1a1aa"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      onFocus={() => setConfirmPasswordFocused(true)}
                      onBlur={() => setConfirmPasswordFocused(false)}
                      editable={!isSubmitting}
                    />
                    <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
                      {showConfirmPassword ? (
                        <EyeOff color="#9CA3AF" size={20} />
                      ) : (
                        <Eye color="#9CA3AF" size={20} />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

                <Button
                  size="lg"
                  className="rounded-xl mt-4"
                  onPress={handleSignUp}
                  disabled={isSubmitting}>
                  {isSubmitting ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text className="text-white text-lg font-semibold">Sign Up</Text>
                  )}
                </Button>

                <View className="flex-row justify-center items-center mb-10">
                  <Text variant="muted" className="text-lg">
                    Already have an account?{' '}
                  </Text>
                  <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                    <Text className="text-primary font-bold text-lg">Sign in</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View className="gap-5">
                <View className="flex-row justify-between gap-2">
                  {otp.map((digit, index) => (
                    <View
                      key={index}
                      className={`flex-1 h-14 border rounded-xl bg-white items-center justify-center ${
                        digit ? 'border-primary' : 'border-gray-300'
                      }`}>
                      <TextInput
                        ref={(ref) => {
                          otpRefs.current[index] = ref;
                        }}
                        className="text-xl font-bold text-center text-primary w-full h-full"
                        keyboardType="number-pad"
                        maxLength={OTP_LENGTH}
                        value={digit}
                        onChangeText={(text) => handleOtpChange(text, index)}
                        onKeyPress={(e) => handleOtpKeyPress(e, index)}
                        editable={!isSubmitting}
                      />
                    </View>
                  ))}
                </View>

                <Button
                  size="lg"
                  className="rounded-xl mt-2"
                  onPress={handleVerifyOtp}
                  disabled={isSubmitting}>
                  {isSubmitting ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text className="text-white text-lg font-semibold">Verify & Continue</Text>
                  )}
                </Button>

                <View className="flex-row justify-between items-center mt-2">
                  <TouchableOpacity onPress={handleResend} disabled={isSubmitting}>
                    <Text className="text-primary font-semibold">Resend Code</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                    <Text className="text-gray-600 font-medium">Already confirmed? Login</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
