import 'package:flutter_bloc/flutter_bloc.dart';
import '../../data/repositories/auth_repository.dart';
import '../../../../core/errors/app_exception.dart';
import 'auth_event.dart';
import 'auth_state.dart';

class AuthBloc extends Bloc<AuthEvent, AuthState> {
  final AuthRepository _repository;

  AuthBloc({required AuthRepository repository})
      : _repository = repository,
        super(const AuthInitial()) {
    on<AuthCheckSession>(_onCheckSession);
    on<AuthLoginWithEmail>(_onLoginWithEmail);
    on<AuthLoginWithPhone>(_onLoginWithPhone);
    on<AuthRegisterWithEmail>(_onRegisterWithEmail);
    on<AuthRegisterWithPhone>(_onRegisterWithPhone);
    on<AuthVerifyOtp>(_onVerifyOtp);
    on<AuthLogout>(_onLogout);
    on<AuthDeleteAccount>(_onDeleteAccount);
  }

  Future<void> requestPasswordReset(String email) =>
      _repository.requestPasswordReset(email);

  Future<void> _onDeleteAccount(
      AuthDeleteAccount event, Emitter<AuthState> emit) async {
    emit(const AuthLoading());
    try {
      await _repository.deleteAccount();
      emit(const AuthUnauthenticated());
    } on AppException catch (e) {
      emit(AuthError(e.message));
    } catch (e) {
      emit(AuthError(e.toString()));
    }
  }

  Future<void> _onCheckSession(
      AuthCheckSession event, Emitter<AuthState> emit) async {
    final user = await _repository.restoreSession();
    if (user != null) {
      emit(AuthAuthenticated(user));
    } else {
      emit(const AuthUnauthenticated());
    }
  }

  Future<void> _onLoginWithEmail(
      AuthLoginWithEmail event, Emitter<AuthState> emit) async {
    emit(const AuthLoading());
    try {
      final tokens = await _repository.loginWithEmail(
        email: event.email,
        password: event.password,
      );
      emit(AuthAuthenticated(tokens.user));
    } on AppException catch (e) {
      emit(AuthError(e.message));
    } catch (e) {
      emit(AuthError(e.toString()));
    }
  }

  Future<void> _onLoginWithPhone(
      AuthLoginWithPhone event, Emitter<AuthState> emit) async {
    emit(const AuthLoading());
    try {
      final tokens = await _repository.loginWithPhone(
        phone: event.phone,
        password: event.password,
      );
      emit(AuthAuthenticated(tokens.user));
    } on AppException catch (e) {
      emit(AuthError(e.message));
    } catch (e) {
      emit(AuthError(e.toString()));
    }
  }

  Future<void> _onRegisterWithEmail(
      AuthRegisterWithEmail event, Emitter<AuthState> emit) async {
    emit(const AuthLoading());
    try {
      final tokens = await _repository.registerWithEmail(
        email: event.email,
        password: event.password,
        countryCode: event.countryCode,
      );
      emit(AuthAuthenticated(tokens.user));
    } on AppException catch (e) {
      emit(AuthError(e.message));
    } catch (e) {
      emit(AuthError(e.toString()));
    }
  }

  Future<void> _onLogout(AuthLogout event, Emitter<AuthState> emit) async {
    await _repository.logout();
    emit(const AuthUnauthenticated());
  }

  Future<void> _onRegisterWithPhone(
      AuthRegisterWithPhone event, Emitter<AuthState> emit) async {
    emit(const AuthLoading());
    try {
      final tokens = await _repository.registerWithPhone(
        phone: event.phone,
        password: event.password,
        countryCode: event.countryCode,
      );
      emit(AuthAuthenticated(tokens.user));
    } on AppException catch (e) {
      emit(AuthError(e.message));
    } catch (e) {
      emit(AuthError(e.toString()));
    }
  }

  Future<void> _onVerifyOtp(
      AuthVerifyOtp event, Emitter<AuthState> emit) async {
    emit(const AuthLoading());
    try {
      await _repository.verifyOtp(
        phone: event.phone,
        otp: event.otp,
      );
      emit(const AuthUnauthenticated());
    } on AppException catch (e) {
      emit(AuthError(e.message));
    } catch (e) {
      emit(AuthError(e.toString()));
    }
  }
}
