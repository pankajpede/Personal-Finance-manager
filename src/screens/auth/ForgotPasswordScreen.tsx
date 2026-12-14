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
import { ChevronLeft, Eye, EyeOff, Lightbulb, Lock, Mail } from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { Button, Label, Text } from '../../services/UIComponents';
import { resetEmailSchema, resetPasswordSchema } from '../../schemas/auth';
import {
  sendPasswordResetEmail,
  updatePassword,
  verifyRecoveryOtp,
} from '../../services/supabase/auth';

type AuthScreenNavigationProp = NativeStackNavigationProp<RootStackParamList>;

const OTP_LENGTH = 6;

export default function ForgotPasswordScreen() {
  const navigation = useNavigation<AuthScreenNavigationProp>();

  const [currentStep, setCurrentStep] = useState<'EMAIL' | 'OTP' | 'PASSWORD'>('EMAIL');
  const [timer, setTimer] = useState(60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [resendCount, setResendCount] = useState(0);

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmPasswordFocused, setConfirmPasswordFocused] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  React.useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isTimerRunning && timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    } else if (timer === 0) {
      setIsTimerRunning(false);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTimerRunning, timer]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleGetOtp = async () => {
    setErrorMessage(null);
    const parsed = resetEmailSchema.safeParse({ email });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'Please enter a valid email');
      return;
    }

    try {
      setIsSubmitting(true);
      await sendPasswordResetEmail(parsed.data.email);
      setCurrentStep('OTP');
      setTimer(60);
      setIsTimerRunning(true);
      setResendCount(0);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to send reset code');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMessage(null);
    const code = otp.join('');
    if (code.length !== OTP_LENGTH) {
      setErrorMessage(`Please enter the ${OTP_LENGTH}-digit code from your email`);
      return;
    }

    try {
      setIsSubmitting(true);
      await verifyRecoveryOtp(email, code);
      setCurrentStep('PASSWORD');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid or expired verification code');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordUpdate = async () => {
    setErrorMessage(null);
    const parsed = resetPasswordSchema.safeParse({ newPassword, confirmPassword });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'Invalid password');
      return;
    }

    try {
      setIsSubmitting(true);
      await updatePassword(parsed.data.newPassword);
      Alert.alert('Password updated', 'Your password has been updated successfully.', [
        { text: 'Continue', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'ClientTabs' }] }) },
      ]);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update password');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCount >= 2 || isSubmitting) return;
    setErrorMessage(null);
    try {
      setIsSubmitting(true);
      await sendPasswordResetEmail(email);
      setTimer(60);
      setIsTimerRunning(true);
      setResendCount((prev) => prev + 1);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to resend code');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputRefs = useRef<Array<TextInput | null>>([]);
  const handleOtpChange = (text: string, index: number) => {
    const digitsOnly = text.replace(/[^0-9]/g, '');
    if (digitsOnly.length > 1) {
      const next = [...otp];
      for (let i = 0; i < OTP_LENGTH - index && i < digitsOnly.length; i += 1) {
        next[index + i] = digitsOnly[i] ?? '';
      }
      setOtp(next);
      const focusIdx = Math.min(index + digitsOnly.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const newOtp = [...otp];
    newOtp[index] = digitsOnly;
    setOtp(newOtp);

    if (digitsOnly.length === 1 && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (
    e: NativeSyntheticEvent<TextInputKeyPressEventData>,
    index: number,
  ) => {
    if (e.nativeEvent.key === 'Backspace' && otp[index] === '' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      {/* Header (Fixed at Top) */}
      <View className="px-6 pt-2 pb-2">
        <Button variant="ghost" size="icon" onPress={() => navigation.goBack()} className="-ml-2">
          <ChevronLeft color="black" size={24} />
        </Button>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View className="px-6 pb-10">
            {/* Title */}
            <View className="mb-8 items-start">
              <View className="flex-row items-center justify-start mb-2">
                <View className="w-10 h-10 bg-primary rounded-lg mr-3 items-center justify-center">
                  <Lightbulb color="white" size={17} />
                </View>
                <Text className="text-2xl font-bold text-primary">
                  {currentStep === 'EMAIL' && 'Forgot Password?'}
                  {currentStep === 'OTP' && 'Verify OTP'}
                  {currentStep === 'PASSWORD' && 'Reset Password'}
                </Text>
              </View>
              <Text className="text-start text-gray-500 text-lg pr-4 mt-2">
                {currentStep === 'EMAIL' &&
                  "Don't worry! It happens. Please enter the email address associated with your account."}
                {currentStep === 'OTP' && 'Enter the 6-digit verification code sent to your email.'}
                {currentStep === 'PASSWORD' &&
                  'Create a new password. Ensure it differs from previously used passwords.'}
              </Text>
            </View>

            {errorMessage ? (
              <View className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3">
                <Text className="text-red-700 text-sm">{errorMessage}</Text>
              </View>
            ) : null}

            <View className="gap-5">
              {/* EMAIL STEP */}
              {currentStep === 'EMAIL' && (
                <>
                  <View>
                    <Label className="mb-2 ml-1 text-gray-800 text-md">
                      Enter your email address
                    </Label>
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

                  <Button
                    size="lg"
                    className="rounded-xl mt-6"
                    onPress={handleGetOtp}
                    disabled={isSubmitting}>
                    {isSubmitting ? (
                      <ActivityIndicator color="white" />
                    ) : (
                      <Text className="text-white text-lg font-semibold">Get OTP</Text>
                    )}
                  </Button>
                </>
              )}

              {/* OTP STEP */}
              {currentStep === 'OTP' && (
                <>
                  {resendCount < 2 && (
                    <View>
                      <View className="flex-row justify-between items-center mb-2">
                        <Label className="ml-1 text-gray-800 text-md">Enter 6-Digit OTP</Label>
                        {timer > 0 ? (
                          <Text className="text-primary font-medium">{formatTime(timer)}</Text>
                        ) : (
                          <TouchableOpacity onPress={handleResendOtp} disabled={resendCount >= 2}>
                            <Text
                              className={`${
                                resendCount >= 2 ? 'text-gray-400' : 'text-red-500'
                              } font-bold`}>
                              {resendCount >= 2 ? 'Try after 15 min' : 'Resend Code'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      <View className="flex-row justify-between gap-2 mt-2">
                        {otp.map((digit, index) => (
                          <View
                            key={index}
                            className={`flex-1 h-14 border rounded-xl bg-white items-center justify-center ${
                              digit ? 'border-primary' : 'border-gray-300'
                            }`}>
                            <TextInput
                              ref={(ref) => {
                                inputRefs.current[index] = ref;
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
                    </View>
                  )}

                  {resendCount >= 2 && timer === 0 ? (
                    <View className="items-center justify-center mt-10">
                      <Text className="text-xl font-bold text-gray-800 text-center mb-4">
                        Maximum attempts reached
                      </Text>
                      <Text className="text-base text-gray-500 text-center mb-8 px-4">
                        You have exceeded the maximum number of attempts. Please try again later.
                      </Text>
                      <Button
                        size="lg"
                        className="rounded-xl w-full"
                        onPress={() => navigation.navigate('Login')}
                        label="Back to Login"
                        variant="outline"
                      />
                    </View>
                  ) : (
                    <Button
                      size="lg"
                      className="rounded-xl mt-6"
                      onPress={handleVerifyOtp}
                      disabled={isSubmitting}>
                      {isSubmitting ? (
                        <ActivityIndicator color="white" />
                      ) : (
                        <Text className="text-white text-lg font-semibold">Verify & Proceed</Text>
                      )}
                    </Button>
                  )}
                </>
              )}

              {/* PASSWORD STEP */}
              {currentStep === 'PASSWORD' && (
                <>
                  <View>
                    <Label className="mb-2 ml-1 text-gray-800 text-md">New Password</Label>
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
                        value={newPassword}
                        onChangeText={setNewPassword}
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
                    <Label className="mb-2 ml-1 text-gray-800 text-md">Confirm Password</Label>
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
                    className="rounded-xl mt-6"
                    onPress={handlePasswordUpdate}
                    disabled={isSubmitting}>
                    {isSubmitting ? (
                      <ActivityIndicator color="white" />
                    ) : (
                      <Text className="text-white text-lg font-semibold">Update Password</Text>
                    )}
                  </Button>
                </>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
