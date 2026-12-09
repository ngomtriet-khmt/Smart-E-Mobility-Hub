import { Body, Controller, Get, HttpCode, Patch, Post, Req } from '@nestjs/common';
import { AuthController } from '../../controller/auth.controller';
import { User } from '../../domain/entities';
import { LoginDto, PreferencesDto } from '../dto/requests';
import { userView } from '../dto/views';
import { CurrentUser, Public } from '../security/decorators';
import { TokenStore } from '../security/token.store';

/** Router của AuthController – UC09, UC10. */
@Controller('auth')
export class AuthRoutes {
  constructor(
    private readonly auth: AuthController,
    private readonly tokens: TokenStore,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    const user = this.auth.login(dto.username, dto.password, dto.portal);
    return { token: this.tokens.issue(user.getUserId(), user.getRole()), user: userView(user) };
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Req() req: { token?: string }) {
    this.tokens.revoke(req.token);
    this.auth.logout();
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return userView(user);
  }

  @Patch('preferences')
  preferences(@CurrentUser() user: User, @Body() dto: PreferencesDto) {
    if (dto.themeMode) this.auth.toggleTheme(user, dto.themeMode);
    if (dto.language) this.auth.changeLanguage(user, dto.language);
    return userView(user);
  }
}
